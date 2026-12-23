/**
 * Hearth & Roast — Texture Pack 05A: Diorama Props, Furnishings & Botanical Foliage Swatches
 *
 * Single source of truth for all modular 3D prop material swatches, procedural Canvas 2D
 * bakers for Pack 05A (burnished brass, aged copper, burlap, chalkboard, glazed ceramic,
 * terracotta clay, woven rug, feathered botanical foliage cards), and Pack 02 oak wood-grain
 * reuse for hand-carved furniture/counters.
 *
 * NOTE: Character textiles (felted-wool skin, ribbed beanies, knit scarves, canvas aprons)
 * are intentionally deferred to Pass C and are NOT defined here.
 */

import {
  ResolvedTexturePackConfig,
  TexturePackConfig,
  createSurfaceCanvas,
  mulberry32,
  resolveTexturePackConfig,
  seedFromSlotId,
} from './prng';
import { paintTimberOakSwatch } from './timberOak';

export type Pack05APropSwatchId =
  | 'prop_brass'
  | 'prop_copper'
  | 'prop_burlap'
  | 'prop_chalkboard'
  | 'prop_ceramic'
  | 'prop_terracotta_pot'
  | 'prop_rug'
  | 'prop_foliage_card';

export type PropMaterialId =
  | 'oak_top'
  | 'oak_dark'
  | 'cream_panel'
  | 'toe_kick'
  | 'espresso_metal'
  | 'brass_accent'
  | 'ceramic_white'
  | 'coffee_liquid'
  | 'pastry_gold'
  | 'sage_fabric'
  | 'terracotta_felt'
  | 'water_basin'
  | 'prop_glass'
  | 'highlight_amber'
  | Pack05APropSwatchId;

export interface PropMaterialSwatchSpec {
  color: number;
  alpha?: number;
  doubleSided?: boolean;
  metallicAccent?: boolean;
  translucent?: boolean;
  /** True when the material uses a feathered alpha-cutout card with depthMask = false */
  alphaCard?: boolean;
  /** True when this swatch has a procedural Canvas 2D texture baked by Pack 05A or Pack 02 */
  proceduralTexture?: boolean;
  /** True if the procedural canvas should tile seamlessly (repeat wrap) */
  repeatWrap?: boolean;
  /** Soft specular catchlight size (0 for strictly matte surfaces) */
  specularSize?: number;
  /** Soft rim light strength */
  rimIntensity?: number;
  label: string;
  shortLabel?: string;
}

export const PACK05A_PROP_SWATCH_IDS: readonly Pack05APropSwatchId[] = [
  'prop_brass',
  'prop_copper',
  'prop_burlap',
  'prop_chalkboard',
  'prop_ceramic',
  'prop_terracotta_pot',
  'prop_rug',
  'prop_foliage_card',
] as const;

export const PROP_MATERIAL_SPECS: Record<PropMaterialId, PropMaterialSwatchSpec> = {
  // Core functional counter & furnishing materials (reusing Pack 02 & Pack 05A textures)
  oak_top: {
    color: 0xd99e59,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.02,
    rimIntensity: 0.04,
    label: 'Honey Oak Countertop',
  },
  oak_dark: {
    color: 0x7c4e2f,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.03,
    rimIntensity: 0.04,
    label: 'Roasted Oak Cabinet',
  },
  cream_panel: { color: 0xf7ecd6, specularSize: 0, rimIntensity: 0.03, label: 'Warm Cream Wainscot Panel' },
  toe_kick: { color: 0x452b1f, specularSize: 0, rimIntensity: 0.02, label: 'Espresso Toe Kick' },
  espresso_metal: {
    color: 0x3b2c27,
    metallicAccent: true,
    specularSize: 0.05,
    rimIntensity: 0.07,
    label: 'Espresso Machine Iron',
  },
  brass_accent: {
    color: 0xd6a145,
    metallicAccent: true,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.06,
    rimIntensity: 0.08,
    label: 'Burnished Brass Accent',
  },
  ceramic_white: {
    color: 0xfefaf2,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.05,
    rimIntensity: 0.06,
    label: 'Glazed Ceramic Mug',
  },
  coffee_liquid: { color: 0x523020, specularSize: 0.04, rimIntensity: 0.03, label: 'Fresh Espresso Crema' },
  pastry_gold: { color: 0xd98a3b, specularSize: 0.02, rimIntensity: 0.04, label: 'Baked Brioche Gold' },
  sage_fabric: { color: 0x6f8f6b, specularSize: 0, rimIntensity: 0.03, label: 'Felted Sage Upholstery' },
  terracotta_felt: { color: 0xc86442, specularSize: 0, rimIntensity: 0.03, label: 'Felted Terracotta Cushion' },
  water_basin: { color: 0x91c2cc, specularSize: 0.05, rimIntensity: 0.04, label: 'Rinse Basin Water' },
  prop_glass: {
    color: 0xcbe8e4,
    alpha: 0.3,
    doubleSided: true,
    translucent: true,
    label: 'Pastry Cloche Glass',
  },
  highlight_amber: { color: 0xf2b950, specularSize: 0.04, rimIntensity: 0.06, label: 'Warm Amber Accent' },

  // Texture Pack 05A — 8 Hand-Painted Diorama Prop & Furnishing Swatches
  prop_brass: {
    color: 0xc99642,
    metallicAccent: true,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.06,
    rimIntensity: 0.09,
    label: 'Burnished Brass',
    shortLabel: 'Brass',
  },
  prop_copper: {
    color: 0xb86b43,
    metallicAccent: true,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.05,
    rimIntensity: 0.08,
    label: 'Aged Copper',
    shortLabel: 'Copper',
  },
  prop_burlap: {
    color: 0xcbb28a,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0,
    rimIntensity: 0.02,
    label: 'Coarse Woven Burlap',
    shortLabel: 'Burlap',
  },
  prop_chalkboard: {
    color: 0x2d3234,
    proceduralTexture: true,
    repeatWrap: false,
    specularSize: 0,
    rimIntensity: 0.02,
    label: 'Slate Chalkboard',
    shortLabel: 'Chalkboard',
  },
  prop_ceramic: {
    color: 0xefe5d2,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0.05,
    rimIntensity: 0.06,
    label: 'Glazed Ceramic',
    shortLabel: 'Ceramic',
  },
  prop_terracotta_pot: {
    color: 0xc4512d,
    proceduralTexture: true,
    repeatWrap: true,
    specularSize: 0,
    rimIntensity: 0.03,
    label: 'Terracotta Clay',
    shortLabel: 'Terracotta',
  },
  prop_rug: {
    color: 0xb8744b,
    proceduralTexture: true,
    repeatWrap: false,
    specularSize: 0,
    rimIntensity: 0.02,
    label: 'Woven Rug Fabric',
    shortLabel: 'Woven Rug',
  },
  prop_foliage_card: {
    color: 0x5c7a4d,
    alpha: 1,
    doubleSided: true,
    translucent: true,
    alphaCard: true,
    proceduralTexture: true,
    repeatWrap: false,
    specularSize: 0,
    rimIntensity: 0.03,
    label: 'Botanical Foliage Card',
    shortLabel: 'Foliage',
  },
};

/** Backward-compatible color/alpha/doubleSided lookup map */
export const PROP_MATERIAL_COLORS: Record<
  PropMaterialId,
  { color: number; alpha?: number; doubleSided?: boolean }
> = Object.fromEntries(
  (Object.keys(PROP_MATERIAL_SPECS) as PropMaterialId[]).map((id) => {
    const spec = PROP_MATERIAL_SPECS[id];
    return [
      id,
      {
        color: spec.color,
        ...(spec.alpha !== undefined ? { alpha: spec.alpha } : {}),
        ...(spec.doubleSided !== undefined ? { doubleSided: spec.doubleSided } : {}),
      },
    ];
  })
) as Record<PropMaterialId, { color: number; alpha?: number; doubleSided?: boolean }>;

export const ALL_PROP_MATERIAL_IDS = Object.keys(PROP_MATERIAL_SPECS) as PropMaterialId[];

export function isPack05ASwatchId(id: string): id is Pack05APropSwatchId {
  return (PACK05A_PROP_SWATCH_IDS as readonly string[]).includes(id);
}

/**
 * Paint one of the 8 Pack 05A procedural diorama prop swatches onto a Canvas 2D surface.
 * Deterministic via PRNG seed and honors `TexturePackConfig` (`tileSize`, `seamOpacityScale`,
 * `grainIntensity`, `seedOffset`).
 */
export function paintPack05ASwatchCanvas(
  swatchId: Pack05APropSwatchId,
  config?: TexturePackConfig
): HTMLCanvasElement | null {
  const resolved: ResolvedTexturePackConfig = resolveTexturePackConfig(config);
  const size = resolved.tileSize;
  const canvas = createSurfaceCanvas(size, size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32(seedFromSlotId(swatchId, resolved.seedOffset));
  const scale = size / 256;
  const seamAlpha = (base: number) => Math.min(1, base * resolved.seamOpacityScale);
  const isLigneClaire = resolved.shaderMode === 'ligne_claire';

  switch (swatchId) {
    case 'prop_brass': {
      if (isLigneClaire) {
        // Flat Ligne Claire matte antique brass fill + crisp architectural lip trim (zero micro-noise)
        ctx.fillStyle = '#C99642';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = `rgba(92, 56, 20, ${seamAlpha(0.24).toFixed(3)})`;
        ctx.fillRect(0, size - 6 * scale, size, 6 * scale);
        ctx.fillStyle = '#DFB464';
        ctx.fillRect(0, 0, size, 4 * scale);
        break;
      }

      // Warm antique gold base with soft brushed directional sheen & diffused watercolor highlights
      const baseGrad = ctx.createLinearGradient(0, 0, size, size * 0.85);
      baseGrad.addColorStop(0.0, '#D8A650');
      baseGrad.addColorStop(0.28, '#C8923E');
      baseGrad.addColorStop(0.54, '#E0B566');
      baseGrad.addColorStop(0.78, '#B88032');
      baseGrad.addColorStop(1.0, '#D8A650');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, size, size);

      // Diffused watercolor glow clouds (no harsh mirror glare)
      const blooms = Math.max(8, Math.round(14 * resolved.grainIntensity));
      for (let i = 0; i < blooms; i++) {
        const bx = rand() * size;
        const by = rand() * size;
        const br = (28 + rand() * 44) * scale;
        const isLight = i % 2 === 0;
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, br);
        g.addColorStop(
          0,
          isLight ? 'rgba(252, 232, 180, 0.22)' : 'rgba(116, 74, 24, 0.16)'
        );
        g.addColorStop(1, 'rgba(200, 146, 62, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }

      // Soft brushed directional striations (wrap seamlessly across X)
      const strokes = Math.max(26, Math.round(52 * resolved.grainIntensity));
      ctx.lineWidth = 1.0 * scale;
      for (let i = 0; i < strokes; i++) {
        const y = (i / strokes) * size;
        const wave = (rand() - 0.5) * 2.2 * scale;
        ctx.strokeStyle =
          i % 3 === 0
            ? 'rgba(255, 240, 198, 0.18)'
            : `rgba(110, 68, 22, ${seamAlpha(0.16).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
        ctx.stroke();
      }

      // Warm dark umber rivet/crease shadow band along bottom & top lip
      ctx.fillStyle = `rgba(92, 56, 20, ${seamAlpha(0.22).toFixed(3)})`;
      ctx.fillRect(0, size - 6 * scale, size, 6 * scale);
      ctx.fillStyle = 'rgba(255, 240, 202, 0.18)';
      ctx.fillRect(0, 0, size, 4 * scale);
      break;
    }

    case 'prop_copper': {
      if (isLigneClaire) {
        // Flat Ligne Claire matte roasted copper with crisp edge band (zero blooms/rings)
        ctx.fillStyle = '#B86B43';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#C97F56';
        ctx.fillRect(0, 0, size, 5 * scale);
        ctx.fillStyle = '#8F4C2B';
        ctx.fillRect(0, size - 7 * scale, size, 7 * scale);
        break;
      }

      // Muted warm copper/bronze with crease patina shading and soft rim warmth
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0.0, '#D48A5E'); // warm rim catchlight
      grad.addColorStop(0.16, '#C3744A');
      grad.addColorStop(0.55, '#B3643D'); // primary matte copper body
      grad.addColorStop(0.84, '#954F2E'); // aged crease shadow
      grad.addColorStop(1.0, '#7B3F24');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Hand-hammered / spun copper painterly tonal blooms
      const blooms = Math.max(10, Math.round(18 * resolved.grainIntensity));
      for (let i = 0; i < blooms; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const r = (18 + rand() * 34) * scale;
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        if (i % 5 === 0) {
          // Subtle aged verdigris/olive patina hint tucked into lower creases
          g.addColorStop(0, 'rgba(98, 122, 102, 0.14)');
          g.addColorStop(1, 'rgba(98, 122, 102, 0)');
        } else if (i % 2 === 0) {
          g.addColorStop(0, 'rgba(244, 192, 148, 0.18)');
          g.addColorStop(1, 'rgba(244, 192, 148, 0)');
        } else {
          g.addColorStop(0, 'rgba(84, 38, 22, 0.16)');
          g.addColorStop(1, 'rgba(84, 38, 22, 0)');
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }

      // Soft horizontal lathe-spun copper grain
      const rings = Math.max(18, Math.round(36 * resolved.grainIntensity));
      ctx.lineWidth = 1.0 * scale;
      for (let i = 0; i < rings; i++) {
        const y = (i / rings) * size;
        ctx.strokeStyle =
          i % 2 === 0
            ? 'rgba(248, 206, 170, 0.14)'
            : `rgba(74, 34, 18, ${seamAlpha(0.18).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      break;
    }

    case 'prop_burlap': {
      // Matte tan/oatmeal burlap base (zero fiber flecks in Ligne Claire; keeps crisp bean stencil)
      ctx.fillStyle = '#C9AF86';
      ctx.fillRect(0, 0, size, size);

      if (!isLigneClaire) {
        // Soft gouache fabric fold shading
        const foldGrad = ctx.createLinearGradient(0, 0, size, size);
        foldGrad.addColorStop(0.0, 'rgba(244, 232, 204, 0.16)');
        foldGrad.addColorStop(0.45, 'rgba(130, 96, 58, 0.08)');
        foldGrad.addColorStop(0.75, 'rgba(92, 64, 38, 0.18)');
        foldGrad.addColorStop(1.0, 'rgba(244, 232, 204, 0.14)');
        ctx.fillStyle = foldGrad;
        ctx.fillRect(0, 0, size, size);

        // Crosshatch warp & weft jute weave (muted 28-36% interior ink hierarchy)
        const step = Math.max(4, Math.round(7 * scale));
        const weftAlpha = seamAlpha(0.28);
        const warpAlpha = seamAlpha(0.24);
        for (let y = 0; y < size; y += step) {
          const jitter = (rand() - 0.5) * 1.1 * scale;
          ctx.strokeStyle =
            (y / step) % 2 === 0
              ? `rgba(118, 86, 54, ${weftAlpha.toFixed(3)})`
              : 'rgba(240, 224, 192, 0.22)';
          ctx.lineWidth = (1.6 + rand() * 0.7) * scale;
          ctx.beginPath();
          ctx.moveTo(0, y + jitter);
          ctx.lineTo(size, y + jitter);
          ctx.stroke();
        }
        for (let x = 0; x < size; x += step) {
          const jitter = (rand() - 0.5) * 1.1 * scale;
          ctx.strokeStyle =
            (x / step) % 2 === 0
              ? `rgba(104, 74, 46, ${warpAlpha.toFixed(3)})`
              : 'rgba(242, 226, 196, 0.18)';
          ctx.lineWidth = (1.5 + rand() * 0.6) * scale;
          ctx.beginPath();
          ctx.moveTo(x + jitter, 0);
          ctx.lineTo(x + jitter, size);
          ctx.stroke();
        }

        // Coarse fiber flecks
        const flecks = Math.max(30, Math.round(75 * resolved.grainIntensity));
        for (let i = 0; i < flecks; i++) {
          const fx = rand() * size;
          const fy = rand() * size;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(84, 58, 34, 0.20)' : 'rgba(246, 235, 210, 0.24)';
          ctx.fillRect(fx, fy, (2 + rand() * 4) * scale, 1.4 * scale);
        }
      }

      // Subtle dark coffee-bean burlap stencil badge centered on sack face
      ctx.save();
      ctx.translate(size * 0.5, size * 0.52);
      ctx.fillStyle = `rgba(62, 40, 29, ${seamAlpha(0.42).toFixed(3)})`;
      ctx.strokeStyle = `rgba(62, 40, 29, ${seamAlpha(0.36).toFixed(3)})`;
      ctx.lineWidth = 2.0 * scale;
      // Stencil ring
      ctx.beginPath();
      ctx.arc(0, 0, 42 * scale, 0, Math.PI * 2);
      ctx.stroke();
      // Three roasted bean silhouettes
      const beans: ReadonlyArray<[number, number, number]> = [
        [-13 * scale, -8 * scale, -0.35],
        [14 * scale, -6 * scale, 0.42],
        [0, 14 * scale, 0.15],
      ];
      for (const [bx, by, rot] of beans) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 11 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#C9AF86';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.moveTo(-7 * scale, -1 * scale);
        ctx.quadraticCurveTo(0, 2.2 * scale, 7 * scale, -1 * scale);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'prop_chalkboard': {
      // Deep charcoal-slate matte surface with dusty chalk-wipe mottling & crisp hand-lettered chalk menu
      ctx.fillStyle = '#2A3032';
      ctx.fillRect(0, 0, size, size);

      if (!isLigneClaire) {
        // Subtle slate vignette
        const vig = ctx.createRadialGradient(
          size * 0.5,
          size * 0.45,
          size * 0.12,
          size * 0.5,
          size * 0.5,
          size * 0.72
        );
        vig.addColorStop(0, 'rgba(72, 82, 86, 0.16)');
        vig.addColorStop(1, 'rgba(20, 24, 26, 0.42)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, size, size);

        // Dusty chalk-wipe clouds
        const wipes = Math.max(8, Math.round(16 * resolved.grainIntensity));
        for (let i = 0; i < wipes; i++) {
          const wx = 18 * scale + rand() * (size - 36 * scale);
          const wy = 18 * scale + rand() * (size - 36 * scale);
          const wr = (18 + rand() * 32) * scale;
          const g = ctx.createRadialGradient(wx, wy, 1, wx, wy, wr);
          g.addColorStop(0, 'rgba(226, 224, 214, 0.085)');
          g.addColorStop(1, 'rgba(226, 224, 214, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);
        }
      }

      // Inner warm-oak frame margin border so board cards stay crisp even without extra frame meshes
      const pad = 12 * scale;
      ctx.strokeStyle = '#2B1B17';
      ctx.lineWidth = 4 * scale;
      ctx.strokeRect(2 * scale, 2 * scale, size - 4 * scale, size - 4 * scale);
      ctx.strokeStyle = 'rgba(235, 227, 208, 0.42)';
      ctx.lineWidth = 1.6 * scale;
      ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

      // Hand-lettered chalk menu typography & doodle lines
      ctx.fillStyle = 'rgba(244, 236, 218, 0.88)';
      ctx.font = `bold ${Math.round(21 * scale)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ROAST MENU', size * 0.5, 40 * scale);

      // Decorative chalk divider with warm amber highlight dot
      ctx.strokeStyle = 'rgba(240, 228, 200, 0.58)';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(32 * scale, 58 * scale);
      ctx.lineTo(size - 32 * scale, 58 * scale);
      ctx.stroke();

      // Menu rows (crisp readable café items)
      const items: ReadonlyArray<[string, string]> = [
        ['Espresso', '3.5'],
        ['Pour Over', '4.5'],
        ['Oat Latte', '5.0'],
        ['Brioche', '4.0'],
        ['Matcha', '4.8'],
      ];
      ctx.font = `${Math.round(14.5 * scale)}px Georgia, serif`;
      items.forEach(([name, price], idx) => {
        const ry = (84 + idx * 28) * scale;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(238, 232, 216, 0.84)';
        ctx.fillText(name, 26 * scale, ry);
        // Dotted leader
        ctx.fillStyle = 'rgba(232, 222, 198, 0.35)';
        for (let dx = 126 * scale; dx < size - 68 * scale; dx += 7 * scale) {
          ctx.fillRect(dx, ry + 2 * scale, 2 * scale, 1.5 * scale);
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(242, 206, 138, 0.88)';
        ctx.fillText(price, size - 26 * scale, ry);
      });

      // Tiny steaming cup chalk sketch at bottom center
      ctx.strokeStyle = 'rgba(240, 232, 214, 0.72)';
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.roundRect(size * 0.5 - 12 * scale, size - 36 * scale, 22 * scale, 14 * scale, 4 * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.5 + 12 * scale, size - 29 * scale, 4 * scale, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      break;
    }

    case 'prop_ceramic': {
      if (isLigneClaire) {
        // Clean flat matte ceramic stoneware fill with crisp foot band (zero speckles)
        ctx.fillStyle = '#EFE5D2';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#DFD1B8';
        ctx.fillRect(0, size - 12 * scale, size, 12 * scale);
        break;
      }

      // Soft cream/warm stone-beige glaze with faint kiln speckling & soft edge catchlights
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0.0, '#F7EFE0');
      grad.addColorStop(0.42, '#EFE4CE');
      grad.addColorStop(0.82, '#E4D6BC');
      grad.addColorStop(1.0, '#F4EBDA');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft rim glaze highlight + foot clay warmth
      ctx.fillStyle = 'rgba(255, 253, 246, 0.34)';
      ctx.fillRect(0, 0, size, 12 * scale);
      ctx.fillStyle = 'rgba(182, 152, 120, 0.16)';
      ctx.fillRect(0, size - 14 * scale, size, 14 * scale);

      // Subtle stoneware clay iron-speckling
      const specks = Math.max(45, Math.round(95 * resolved.grainIntensity));
      for (let i = 0; i < specks; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const sr = (0.8 + rand() * 1.5) * scale;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(126, 98, 72, 0.24)' : 'rgba(164, 138, 108, 0.18)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Faint hand-thrown horizontal glaze bands
      ctx.strokeStyle = `rgba(160, 134, 106, ${seamAlpha(0.14).toFixed(3)})`;
      ctx.lineWidth = 1.2 * scale;
      for (let y = 24 * scale; y < size; y += 32 * scale) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      break;
    }

    case 'prop_terracotta_pot': {
      if (isLigneClaire) {
        // Flat Ligne Claire matte terracotta fill with clean base shadow collar (zero mottling)
        ctx.fillStyle = '#C4512D';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#D16441';
        ctx.fillRect(0, 0, size, 8 * scale);
        ctx.fillStyle = '#9D3D20';
        ctx.fillRect(0, size - 14 * scale, size, 14 * scale);
        break;
      }

      // Matte earthen terracotta clay (#C4512D family) with dust/moisture vertical gradient toward base
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0.0, '#D46A46'); // dry warm rim
      grad.addColorStop(0.22, '#C65734'); // classic terracotta mid
      grad.addColorStop(0.68, '#B54726'); // richer lower body
      grad.addColorStop(1.0, '#8E341B'); // damp soil/water base darkening
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle chalky mineral efflorescence & kiln mottling
      const mottles = Math.max(12, Math.round(24 * resolved.grainIntensity));
      for (let i = 0; i < mottles; i++) {
        const mx = rand() * size;
        const my = rand() * size;
        const mr = (14 + rand() * 26) * scale;
        const g = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
        const isMineral = i % 3 === 0;
        g.addColorStop(
          0,
          isMineral ? 'rgba(242, 212, 186, 0.14)' : 'rgba(86, 30, 16, 0.14)'
        );
        g.addColorStop(1, 'rgba(196, 81, 45, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }

      // Faint potter's wheel ribs
      const ribs = 14;
      for (let i = 0; i < ribs; i++) {
        const y = ((i + 0.5) / ribs) * size;
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(74, 26, 14, ${seamAlpha(0.18).toFixed(3)})`
            : 'rgba(242, 186, 152, 0.12)';
        ctx.lineWidth = 1.2 * scale;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      break;
    }

    case 'prop_rug': {
      // Low-contrast warm tapestry weave with geometric border motifs, soft fiber stippling & fringe
      ctx.fillStyle = '#B9744E';
      ctx.fillRect(0, 0, size, size);

      // Warm cream & sage-olive woven border frames
      const outerPad = 14 * scale;
      const innerPad = 30 * scale;
      ctx.fillStyle = '#C98A5F';
      ctx.fillRect(outerPad, outerPad, size - outerPad * 2, size - outerPad * 2);

      // Subtle sage & ochre tapestry border strip
      ctx.strokeStyle = '#6C7D60';
      ctx.lineWidth = 10 * scale;
      ctx.strokeRect(
        outerPad + 6 * scale,
        outerPad + 6 * scale,
        size - (outerPad + 6 * scale) * 2,
        size - (outerPad + 6 * scale) * 2
      );

      ctx.strokeStyle = '#E5CFA8';
      ctx.lineWidth = 2.4 * scale;
      ctx.strokeRect(innerPad, innerPad, size - innerPad * 2, size - innerPad * 2);

      // Low-contrast diamond medallion motif in the center
      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);
      const drawDiamond = (rx: number, ry: number, fill: string, stroke?: string) => {
        ctx.beginPath();
        ctx.moveTo(0, -ry);
        ctx.lineTo(rx, 0);
        ctx.lineTo(0, ry);
        ctx.lineTo(-rx, 0);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2 * scale;
          ctx.stroke();
        }
      };
      drawDiamond(64 * scale, 64 * scale, '#A75E3B', 'rgba(235, 214, 178, 0.55)');
      drawDiamond(40 * scale, 40 * scale, '#718264', 'rgba(235, 214, 178, 0.45)');
      drawDiamond(18 * scale, 18 * scale, '#DFC498');
      ctx.restore();

      // Repeating corner geometric lozenges
      const cornerPts: ReadonlyArray<[number, number]> = [
        [innerPad + 16 * scale, innerPad + 16 * scale],
        [size - innerPad - 16 * scale, innerPad + 16 * scale],
        [innerPad + 16 * scale, size - innerPad - 16 * scale],
        [size - innerPad - 16 * scale, size - innerPad - 16 * scale],
      ];
      for (const [cx, cy] of cornerPts) {
        ctx.fillStyle = 'rgba(235, 214, 176, 0.48)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8 * scale);
        ctx.lineTo(cx + 8 * scale, cy);
        ctx.lineTo(cx, cy + 8 * scale);
        ctx.lineTo(cx - 8 * scale, cy);
        ctx.closePath();
        ctx.fill();
      }

      // Soft woven weft ribs & fiber stippling (omitted in Ligne Claire so geometric blocks stay clean)
      if (!isLigneClaire) {
        const weftStep = Math.max(3, Math.round(4 * scale));
        for (let y = 0; y < size; y += weftStep) {
          ctx.fillStyle =
            (y / weftStep) % 2 === 0
              ? `rgba(68, 38, 24, ${seamAlpha(0.13).toFixed(3)})`
              : 'rgba(250, 236, 206, 0.08)';
          ctx.fillRect(0, y, size, 1.5 * scale);
        }
      }

      // Gentle knotted fringe tinting along left & right edges
      ctx.fillStyle = '#E8D9BC';
      for (let y = 8 * scale; y < size - 8 * scale; y += 6 * scale) {
        ctx.fillRect(0, y, 7 * scale, 3 * scale);
        ctx.fillRect(size - 7 * scale, y, 7 * scale, 3 * scale);
      }
      break;
    }

    case 'prop_foliage_card': {
      // Matte gouache olive/sage/forest botanical foliage cluster with FEATHERED ALPHA EDGES
      // and ZERO white die-cut borders. Transparent background so depthMask = false blends cleanly.
      ctx.clearRect(0, 0, size, size);

      const leafPalette = ['#425D38', '#527044', '#668452', '#7A9660', '#395031'];
      const centerX = size * 0.5;
      const centerY = size * 0.46;

      // Soft trailing stems in warm olive-brown
      ctx.strokeStyle = 'rgba(72, 58, 40, 0.72)';
      ctx.lineWidth = 2.4 * scale;
      for (let s = 0; s < 5; s++) {
        const spread = (s - 2) * 28 * scale;
        ctx.beginPath();
        ctx.moveTo(centerX + spread * 0.25, 28 * scale);
        ctx.quadraticCurveTo(
          centerX + spread * 0.75,
          centerY,
          centerX + spread * 1.05,
          size - 26 * scale - Math.abs(s - 2) * 14 * scale
        );
        ctx.stroke();
      }

      // Layered gouache botanical leaves with soft outer alpha feathering (NO white outline)
      const leafCount = 34;
      for (let i = 0; i < leafCount; i++) {
        const t = i / leafCount;
        const angle = (rand() - 0.5) * 1.85;
        const distX = (rand() - 0.5) * size * 0.62;
        const distY = (t - 0.44) * size * 0.68;
        const lx = centerX + distX * (0.65 + (1 - Math.abs(t - 0.5)) * 0.45);
        const ly = centerY + distY;
        const rx = (18 + rand() * 14) * scale;
        const ry = (8.5 + rand() * 5.5) * scale;
        const fill = leafPalette[Math.floor(rand() * leafPalette.length)];

        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(angle);

        if (!isLigneClaire) {
          // Soft feathered edge aura (matching leaf hue at low alpha — never white!)
          ctx.fillStyle = 'rgba(66, 93, 56, 0.28)';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx + 2.4 * scale, ry + 1.8 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Main botanical leaf body
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(-rx, 0);
        ctx.quadraticCurveTo(0, -ry * 1.25, rx, 0);
        ctx.quadraticCurveTo(0, ry * 1.25, -rx, 0);
        ctx.closePath();
        ctx.fill();
        if (isLigneClaire) {
          ctx.strokeStyle = '#2B1B17';
          ctx.lineWidth = 1.3 * scale;
          ctx.stroke();
        }

        // Subtle warm-sage highlight half
        ctx.fillStyle = 'rgba(176, 198, 134, 0.22)';
        ctx.beginPath();
        ctx.moveTo(-rx * 0.75, 0);
        ctx.quadraticCurveTo(0, -ry * 0.9, rx * 0.8, 0);
        ctx.closePath();
        ctx.fill();

        // Muted interior midrib vein (32% ink hierarchy)
        ctx.strokeStyle = `rgba(43, 27, 23, ${seamAlpha(0.32).toFixed(3)})`;
        ctx.lineWidth = 1.1 * scale;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.82, 0);
        ctx.lineTo(rx * 0.78, 0);
        ctx.stroke();

        ctx.restore();
      }
      break;
    }
  }

  return canvas;
}

/**
 * Paint a procedural Canvas 2D surface for any textured `PropMaterialId`.
 * Reuses Pack 02 wood-grain (`paintTimberOakSwatch`) for `oak_top` and `oak_dark`
 * so furniture/shelf/counter wood never duplicates canvas baking logic.
 */
export function paintPropMaterialCanvas(
  matId: PropMaterialId,
  config?: TexturePackConfig
): HTMLCanvasElement | null {
  const resolved = resolveTexturePackConfig(config);
  if (matId === 'oak_top') {
    return paintTimberOakSwatch('oak_floorboards', resolved);
  }
  if (matId === 'oak_dark') {
    return paintTimberOakSwatch('umber_timber', resolved);
  }
  if (matId === 'brass_accent') {
    return paintPack05ASwatchCanvas('prop_brass', resolved);
  }
  if (matId === 'ceramic_white') {
    return paintPack05ASwatchCanvas('prop_ceramic', resolved);
  }
  if (isPack05ASwatchId(matId)) {
    return paintPack05ASwatchCanvas(matId, resolved);
  }
  return null;
}
