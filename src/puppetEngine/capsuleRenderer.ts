import {
  buildCapsuleSvgPath,
  clamp,
  computeCapsuleMetrics,
  computeWardrobeLayerFit,
  type CapsuleGeometryMetrics,
} from './capsuleEngine';
import { DIRECTION_META, LIGNE_CLAIRE_INK } from './constants';
import { drawCuratedBottom } from './curatedBottomRenderer';
import {
  drawCuratedApron,
  drawCuratedBezierArm,
  drawCuratedEyewear,
  drawCuratedFaceFallback,
  drawCuratedFootwear,
  drawCuratedGarment,
  drawCuratedHairBack,
  drawCuratedHairCrown,
  drawCuratedHairExtension,
  drawCuratedHairFront,
  drawCuratedHeadwear,
  drawCuratedProp,
  drawCuratedScarfOrBag,
  sampleCapsuleHalfWidth,
  shadeHexColor,
} from './curatedWardrobeRenderer';
import { drawExpressionTell, drawExpressiveFace } from './expressionRenderer';
import type {
  ActiveViewFilter,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsuleRigPreset,
  ColorMediumId,
  Direction4,
  SolvedCapsuleDepthResult,
} from './types';

export interface StageViewSlot {
  dir: Direction4;
  cx: number;
  floorY: number;
  scale: number;
  mirror: 1 | -1;
  frame: CapsuleEvaluatedFrame;
  /** Optional viewport cell clip rectangle in logical CSS pixels */
  clipRect?: { x: number; y: number; w: number; h: number };
}

export interface StickerScratchBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dilatedCanvas: HTMLCanvasElement;
  dilatedCtx: CanvasRenderingContext2D;
  sizePx: number;
  pxScale: number;
}

export function shadeHex(hex: string, delta: number): string {
  return shadeHexColor(hex, delta);
}

export function getCapsuleHalfWidthAtY(m: CapsuleGeometryMetrics, y: number): number {
  return sampleCapsuleHalfWidth(m, y);
}

function applyMediumToHex(hex: string, medium: ColorMediumId): string {
  if (medium === 'felted_wool') return hex;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;

  if (medium === 'pastel_chalk') {
    r = Math.round(r * 0.78 + 248 * 0.22);
    g = Math.round(g * 0.78 + 242 * 0.22);
    b = Math.round(b * 0.78 + 234 * 0.22);
  } else if (medium === 'watercolor') {
    r = Math.round(r * 0.88 + 250 * 0.12);
    g = Math.round(g * 0.88 + 246 * 0.12);
    b = Math.round(b * 0.88 + 240 * 0.12);
  } else if (medium === 'oil_painting') {
    r = Math.round(r * 0.88);
    g = Math.round(g * 0.86);
    b = Math.round(b * 0.84);
  } else if (medium === 'copic_marker') {
    const avg = (r + g + b) / 3;
    r = clamp(Math.round(avg + (r - avg) * 1.18), 0, 255);
    g = clamp(Math.round(avg + (g - avg) * 1.18), 0, 255);
    b = clamp(Math.round(avg + (b - avg) * 1.18), 0, 255);
  }
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function ensureStickerBuffer(
  existing: StickerScratchBuffer | null,
  pxScale: number
): StickerScratchBuffer {
  const quantized = pxScale <= 1.25 ? 1.25 : pxScale <= 1.85 ? 1.85 : 2.4;
  const sizePx = Math.round(280 * quantized);
  if (existing && existing.sizePx === sizePx) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d')!;

  const dilatedCanvas = document.createElement('canvas');
  dilatedCanvas.width = sizePx;
  dilatedCanvas.height = sizePx;
  const dilatedCtx = dilatedCanvas.getContext('2d')!;

  return { canvas, ctx, dilatedCanvas, dilatedCtx, sizePx, pxScale: quantized };
}

/** Static blueprint studio backdrop + isometric ground ellipses (fallback for non-quad mode) */
export function createStageStaticBackdrop(params: {
  cw: number;
  ch: number;
  dpr: number;
  isGrid2x2: boolean;
  isSitting: boolean;
  activeView: ActiveViewFilter;
  views: StageViewSlot[];
  floorY: number;
  crownY: number;
  seatY: number;
  capsuleHeightLabel: string;
}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(params.cw * params.dpr));
  canvas.height = Math.max(1, Math.round(params.ch * params.dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const { cw, ch, dpr } = params;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0D1517';
  ctx.fillRect(0, 0, cw, ch);

  // Subtle drafting dot grid
  ctx.fillStyle = 'rgba(82, 179, 166, 0.08)';
  for (let y = 16; y < ch; y += 28) {
    for (let x = 16; x < cw; x += 28) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Horizon floor line
  ctx.strokeStyle = 'rgba(82, 179, 166, 0.2)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(24, params.floorY);
  ctx.lineTo(cw - 24, params.floorY);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const v of params.views) {
    ctx.save();
    ctx.fillStyle = 'rgba(242, 230, 213, 0.55)';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(DIRECTION_META[v.dir].code, v.cx, v.floorY + 34);
    ctx.restore();
  }
  return canvas;
}

const EMPTY_LAYER_SET = new Set<CapsuleLayerId>();
const FULL_LAYER_OPACITY: Record<CapsuleLayerId, number> = {
  L01: 1,
  L02: 1,
  L03: 1,
  L04: 1,
  L05: 1,
  L06: 1,
  L07a: 1,
  L07b: 1,
  L08: 1,
  L09: 1,
  L10: 1,
  L11: 1,
  L12: 1,
  L13: 1,
  L14: 1,
  L15: 1,
  L16: 1,
};

function hiddenWithNoShadow(base: Set<CapsuleLayerId>): Set<CapsuleLayerId> {
  if (base.has('L01')) return base;
  const next = new Set(base);
  next.add('L01');
  return next;
}

/**
 * Core 16-Layer Ligne Claire Puppet Renderer (Zero soft gradients, uniform #2B1B17 ink).
 * Draws directly in puppet local space where (0, 0) is the grounded Master Root on Y = 0.
 */
function drawCapsulePuppetCore(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>
): void {
  const { wardrobe, proportions, finish } = preset;
  const m = computeCapsuleMetrics(proportions);
  const isFront = frame.orientation === 'FRONT_34';
  const isGrey = finish === 'GREYSCALE_STUDY';
  const med = wardrobe.colorMedium ?? 'felted_wool';

  const ink = isGrey ? '#2A3136' : LIGNE_CLAIRE_INK;
  const sw = wardrobe.inkWidth || 2.5;
  const hasHat = wardrobe.hatStyle !== 'none';

  const tone = (hex: string | undefined, fallback: string) =>
    applyMediumToHex(hex ?? fallback, med);

  const woolHex = isGrey ? '#D6DADE' : tone(wardrobe.woolBaseHex, '#F2E6D5');
  const feetHex = isGrey ? '#BFC5CB' : tone(wardrobe.feetTintHex, '#DECDB6');
  const footwearHex = isGrey ? '#8A939B' : tone(wardrobe.footwearHex, '#7A5442');
  const footwearAccentHex = isGrey ? '#C8CFD6' : tone(wardrobe.footwearAccentHex, '#F2E6D5');
  const garmentHex = isGrey ? '#B3BAC1' : tone(wardrobe.garmentHex, '#F2E6D5');
  const garmentAccentHex = isGrey ? '#929AA3' : tone(wardrobe.garmentAccentHex, '#D9A13B');
  const bottomHex = isGrey ? '#7D858E' : tone(wardrobe.bottomHex, '#4B636E');
  const bottomAccentHex = isGrey ? '#B9C0C8' : tone(wardrobe.bottomAccentHex, '#F2E6D5');
  const apronHex = isGrey ? '#89929B' : tone(wardrobe.apronHex, '#C85A3A');
  const apronAccentHex = isGrey ? '#5F6770' : tone(wardrobe.apronAccentHex, '#3B2621');
  const scarfHex = isGrey ? '#7A838C' : tone(wardrobe.scarfOrBagHex, '#C85A3A');
  const scarfAccentHex = isGrey ? '#C8CFD6' : tone(wardrobe.scarfOrBagAccentHex, '#F2E6D5');
  const hairHex = isGrey ? '#69727B' : tone(wardrobe.hairHex, '#593A2B');
  const hairAccentHex = isGrey ? '#8F98A1' : tone(wardrobe.hairAccentHex, '#C85A3A');
  const eyewearHex = isGrey ? '#454C54' : tone(wardrobe.eyewearHex, '#3B2621');
  const eyewearAccentHex = isGrey ? '#BAC1C8' : tone(wardrobe.eyewearAccentHex, '#D9A13B');
  const hatHex = isGrey ? '#9DA6AF' : tone(wardrobe.hatHex, '#F2E6D5');
  const hatAccentHex = isGrey ? '#6F7780' : tone(wardrobe.hatAccentHex, '#7A5442');

  const capsuleSvgPath = buildCapsuleSvgPath(m, frame.spineBend, frame.chestPuff);
  const capsulePath2D = new Path2D(capsuleSvgPath);
  const fit = computeWardrobeLayerFit(
    m,
    proportions,
    wardrobe,
    frame.spineBend,
    frame.chestPuff,
    isFront
  );

  const isVisible = (id: CapsuleLayerId) =>
    soloLayers.size > 0 ? soloLayers.has(id) : !hiddenLayers.has(id);

  const withOpacity = (id: CapsuleLayerId, fn: () => void) => {
    if (!isVisible(id)) return;
    const op = layerOpacity[id] ?? 1;
    if (op <= 0.01) return;
    ctx.save();
    if (op < 0.999) ctx.globalAlpha *= op;
    fn();
    ctx.restore();
  };

  for (const layerId of frame.drawOrder) {
    switch (layerId) {
      case 'L01': {
        // Floor contact shadow grounded cleanly inside 1×1 tile footprint on Y = 0
        withOpacity('L01', () => {
          const s = frame.shadowScale;
          ctx.beginPath();
          ctx.ellipse(0, 2, 34 * proportions.capsuleWidth * s, 10.2 * s, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(12, 18, 20, 0.34)';
          ctx.fill();
        });
        break;
      }

      case 'L02': {
        // Stub feet & curated footwear grounded at 0.00H
        withOpacity('L02', () => {
          const drawFoot = (
            node: typeof frame.nodes.farFoot,
            bobY: number,
            isFar: boolean
          ) => {
            if (bobY > 0.6) {
              const liftNorm = clamp(bobY / 12, 0, 1);
              ctx.beginPath();
              ctx.ellipse(
                node.x + 1.5,
                (isFar ? -5.5 : 0.5) + 3.2,
                10.5 * (1 - liftNorm * 0.24) * node.scaleX,
                3.4 * (1 - liftNorm * 0.24) * node.scaleY,
                0,
                0,
                Math.PI * 2
              );
              ctx.fillStyle = `rgba(12, 18, 20, ${0.22 * (1 - liftNorm * 0.45)})`;
              ctx.fill();
            }

            ctx.save();
            ctx.translate(node.x, node.y);
            ctx.rotate(node.rotation);
            ctx.scale(node.scaleX, node.scaleY);

            if (wardrobe.footwearStyle !== 'none') {
              drawCuratedFootwear(
                ctx,
                wardrobe.footwearStyle,
                footwearHex,
                footwearAccentHex,
                ink,
                sw,
                isFront,
                isFar
              );
            } else {
              // Bare mochi stub feet (flat 2-tone cel + uniform #2B1B17 ink)
              const toePull = isFront ? 13.0 : 12.2;
              const heelPull = isFront ? -9.0 : -9.8;
              ctx.beginPath();
              ctx.moveTo(heelPull, -1.2);
              ctx.bezierCurveTo(heelPull - 0.8, -11.8, toePull - 3.0, -11.8, toePull - 0.8, -3.0);
              ctx.quadraticCurveTo(toePull + 1.4, 2.2, toePull - 3.2, 4.2);
              ctx.lineTo(heelPull + 2.4, 4.2);
              ctx.quadraticCurveTo(heelPull - 0.5, 4.0, heelPull, -1.2);
              ctx.closePath();
              ctx.fillStyle = shadeHexColor(feetHex, isFar ? -20 : 0);
              ctx.fill();
              ctx.save();
              ctx.clip();
              ctx.fillStyle = shadeHexColor(feetHex, isFar ? -34 : -18);
              ctx.fillRect(heelPull - 2, 1.0, toePull - heelPull + 6, 4.0);
              ctx.restore();
              ctx.strokeStyle = ink;
              ctx.lineWidth = sw;
              ctx.lineJoin = 'round';
              ctx.stroke();
            }
            ctx.restore();
          };

          drawFoot(frame.nodes.farFoot, frame.farFootBobY, true);
          drawFoot(frame.nodes.nearFoot, frame.nearFootBobY, false);
        });
        break;
      }

      case 'L03': {
        // Back Hair trailing behind torso/shoulders (visible on all 4 angles, follows headBob/tilt)
        if (wardrobe.hairBackStyle === 'none') break;
        withOpacity('L03', () => {
          const l = frame.layers.L03;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedHairBack(
            ctx,
            m,
            wardrobe.hairBackStyle,
            hairHex,
            hairAccentHex,
            ink,
            sw,
            isFront,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L04': {
        // Off-Hand Prop bound to far Bézier arm (L05)
        if (wardrobe.offHandPropStyle === 'none') break;
        withOpacity('L04', () => {
          const l = frame.layers.L04;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          drawCuratedProp(ctx, wardrobe.offHandPropStyle, ink, sw);
          ctx.restore();
        });
        break;
      }

      case 'L05': {
        // Far Arm (+ Sleeve inherited from L07b armholeSocket & sleeveCuff)
        withOpacity('L05', () => {
          drawCuratedBezierArm(ctx, {
            curve: frame.farArmCurve,
            sleeveRule: frame.sleeveRule,
            garmentHex,
            garmentAccentHex,
            woolHex,
            inkHex: ink,
            inkWidth: sw,
            isFar: true,
            armDiam: fit.anchors.armDiam,
            armSleeve: frame.seamAnchors.farArmSleeve,
          });
        });
        break;
      }

      case 'L06': {
        // Base Capsule Body — crisp flat fill + single hard-edged 2-tone cel shadow (Rule 3)
        withOpacity('L06', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          ctx.fillStyle = woolHex;
          ctx.fill(capsulePath2D);

          // Hard-edged 2-tone cel shadow crescent on shadow side (zero blur/airbrush!)
          ctx.save();
          ctx.clip(capsulePath2D);
          ctx.fillStyle = shadeHexColor(woolHex, -20);
          ctx.beginPath();
          ctx.ellipse(
            m.midHalfW * 0.92,
            m.crownLocalY + m.bodyHeight * 0.56,
            m.baseHalfW * 0.88,
            m.bodyHeight * 0.72,
            0.08,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.fillStyle = woolHex;
          ctx.beginPath();
          ctx.ellipse(
            m.midHalfW * 0.42,
            m.crownLocalY + m.bodyHeight * 0.52,
            m.baseHalfW * 0.92,
            m.bodyHeight * 0.74,
            0.05,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // Soft flat lower grounding shadow along belly curve
          ctx.fillStyle = shadeHexColor(woolHex, -16);
          ctx.fillRect(-m.baseHalfW - 8, m.bottomLocalY - 12, (m.baseHalfW + 8) * 2, 22);
          ctx.restore();

          // Crisp uniform warm espresso ink outline (#2B1B17)
          ctx.strokeStyle = ink;
          ctx.lineWidth = sw;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke(capsulePath2D);
          ctx.restore();
        });
        break;
      }

      case 'L07a': {
        // Lower Body Garment — clipped strictly inside L06 single-bean silhouette (no leg bifurcation)
        const bottomStyle = wardrobe.bottomStyle ?? 'none';
        if (bottomStyle === 'none') break;
        withOpacity('L07a', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          ctx.save();
          ctx.clip(capsulePath2D);
          drawCuratedBottom(
            ctx,
            m,
            bottomStyle,
            bottomHex,
            bottomAccentHex,
            ink,
            sw,
            isFront,
            frame.spineBend,
            { ...fit, tucked: frame.tucked, seamAnchors: frame.seamAnchors }
          );
          ctx.restore();

          // Re-stroke L06 outer silhouette once so garment fills stay razor-sharp inside uniform ink
          ctx.strokeStyle = ink;
          ctx.lineWidth = sw;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke(capsulePath2D);
          ctx.restore();
        });
        break;
      }

      case 'L07b': {
        // Upper Body Garment — clipped strictly inside L06 single-bean silhouette
        if (wardrobe.garmentStyle === 'none') break;
        withOpacity('L07b', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          ctx.save();
          ctx.clip(capsulePath2D);
          drawCuratedGarment(
            ctx,
            m,
            wardrobe.garmentStyle,
            garmentHex,
            garmentAccentHex,
            ink,
            sw,
            isFront,
            frame.spineBend,
            { ...fit, tucked: frame.tucked, seamAnchors: frame.seamAnchors }
          );
          ctx.restore();

          // Preserve uniform outer espresso ink contour over L06 silhouette
          ctx.strokeStyle = ink;
          ctx.lineWidth = sw;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke(capsulePath2D);
          ctx.restore();
        });
        break;
      }

      case 'L08': {
        // Apron Overlay — wraps strictly outside L07 Garment
        if (wardrobe.apronStyle === 'none') break;
        withOpacity('L08', () => {
          const l = frame.layers.L08;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedApron(
            ctx,
            m,
            wardrobe.apronStyle,
            apronHex,
            apronAccentHex,
            ink,
            sw,
            isFront,
            frame.spineBend,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L09': {
        // Neckwear / Scarf / Satchel — wraps cleanly over BOTH L07 and L08 straps!
        if (wardrobe.scarfOrBagStyle === 'none') break;
        withOpacity('L09', () => {
          const l = frame.layers.L09;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedScarfOrBag(
            ctx,
            m,
            wardrobe.scarfOrBagStyle,
            scarfHex,
            scarfAccentHex,
            ink,
            sw,
            isFront,
            frame.spineBend,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L10': {
        // Base Crown / Side Cap — stays visible under headwear & tracks headBob/tilt
        const hasBackHair = wardrobe.hairBackStyle !== 'none';
        const effectiveCrownStyle =
          wardrobe.hairCrownStyle && wardrobe.hairCrownStyle !== 'none'
            ? wardrobe.hairCrownStyle
            : hasBackHair || (!hasHat && wardrobe.hairExtensionStyle && wardrobe.hairExtensionStyle !== 'none')
              ? 'short_crop'
              : 'none';
        if (effectiveCrownStyle === 'none') break;
        withOpacity('L10', () => {
          const l = frame.layers.L10;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedHairCrown(
            ctx,
            m,
            effectiveCrownStyle,
            hairHex,
            ink,
            sw,
            isFront,
            hasHat,
            hasBackHair,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L11': {
        // Face & Eyewear (SE / SW only — 3/4 foreshortened eyes + scaled eyewear)
        if (!isFront) break;
        withOpacity('L11', () => {
          const l = frame.layers.L11;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          if (frame.expression.liveFaceEnabled) {
            drawExpressiveFace(ctx, frame.expression, -11.4, 9.6, ink, finish);
          } else {
            drawCuratedFaceFallback(ctx, wardrobe.faceStyle, ink);
          }
          if (wardrobe.eyewearStyle !== 'none') {
            drawCuratedEyewear(
              ctx,
              wardrobe.eyewearStyle,
              eyewearHex,
              eyewearAccentHex,
              sw
            );
          }
          ctx.restore();
        });
        break;
      }

      case 'L12': {
        // Front Fringe / Bangs (SE / SW only — tracks headBob/tilt & peeks naturally under hats)
        if (!isFront || wardrobe.hairFrontStyle === 'none') break;
        withOpacity('L12', () => {
          const l = frame.layers.L12;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedHairFront(ctx, m, wardrobe.hairFrontStyle, hairHex, ink, sw, hasHat, fit);
          ctx.restore();
        });
        break;
      }

      case 'L13': {
        // Hair Extension (top bun, ponytail, twin puffs, ahoge) — AUTO-HIDDEN when L14 Headwear equipped!
        if (hasHat || !wardrobe.hairExtensionStyle || wardrobe.hairExtensionStyle === 'none') break;
        withOpacity('L13', () => {
          const l = frame.layers.L13;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedHairExtension(
            ctx,
            wardrobe.hairExtensionStyle,
            hairHex,
            hairAccentHex,
            ink,
            sw,
            isFront,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L14': {
        // Headwear — layer-aware volume sitting cleanly over L10/L12 hair
        if (wardrobe.hatStyle === 'none') break;
        withOpacity('L14', () => {
          const l = frame.layers.L14;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);
          drawCuratedHeadwear(
            ctx,
            wardrobe.hatStyle,
            hatHex,
            hatAccentHex,
            ink,
            sw,
            isFront,
            m.topHalfW,
            fit
          );
          ctx.restore();
        });
        break;
      }

      case 'L15': {
        // Near Arm (+ Sleeve inherited from L07b armholeSocket & sleeveCuff)
        withOpacity('L15', () => {
          drawCuratedBezierArm(ctx, {
            curve: frame.nearArmCurve,
            sleeveRule: frame.sleeveRule,
            garmentHex,
            garmentAccentHex,
            woolHex,
            inkHex: ink,
            inkWidth: sw,
            isFar: false,
            armDiam: fit.anchors.armDiam,
            armSleeve: frame.seamAnchors.nearArmSleeve,
          });
        });
        break;
      }

      case 'L16': {
        // Main-Hand Prop bound to near Bézier arm (L15)
        if (wardrobe.mainPropStyle === 'none') break;
        withOpacity('L16', () => {
          const l = frame.layers.L16;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          drawCuratedProp(ctx, wardrobe.mainPropStyle, ink, sw);
          ctx.restore();
        });
        break;
      }
    }
  }

  // Diegetic acting tells float cleanly near upper dome on front views
  if (isFront && frame.expression.tellId !== 'none') {
    drawExpressionTell(
      ctx,
      frame.expression,
      m,
      isFront,
      finish,
      frame.nodes.headFace,
      frame.nodes.crownAnchor,
      ink
    );
  }
}

/** Draws the interactive skeleton rig overlay including soft-bend Bézier elbow handles & t=0.5 midpoint ticks */
function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  hoveredNodeKey: string | null,
  activeDragKey: string | null
): void {
  const { nodes, nearArmCurve, farArmCurve } = frame;
  ctx.save();
  ctx.lineCap = 'round';

  // Spine line
  ctx.strokeStyle = 'rgba(82, 179, 166, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(nodes.root.x, nodes.root.y);
  ctx.lineTo(nodes.bodyCom.x, nodes.bodyCom.y);
  ctx.lineTo(nodes.chestCrossbar.x, nodes.chestCrossbar.y);
  ctx.lineTo(nodes.headFace.x, nodes.headFace.y);
  ctx.lineTo(nodes.crownAnchor.x, nodes.crownAnchor.y);
  ctx.stroke();

  // Soft-bend quadratic Bézier arm curves (Shoulder → Elbow control → Hand) + t=0.5 sleeve-break tick
  const drawCurveDebug = (c: typeof nearArmCurve, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.moveTo(c.shoulder.x, c.shoulder.y);
    ctx.lineTo(c.elbow.x, c.elbow.y);
    ctx.lineTo(c.hand.x, c.hand.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#7DD4C8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(c.shoulder.x, c.shoulder.y);
    ctx.quadraticCurveTo(c.elbow.x, c.elbow.y, c.hand.x, c.hand.y);
    ctx.stroke();

    // t = 0.5 sleeve break diamond
    ctx.fillStyle = '#E3B261';
    ctx.beginPath();
    ctx.arc(c.midpoint.x, c.midpoint.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCurveDebug(farArmCurve, 'rgba(227, 178, 97, 0.45)');
  drawCurveDebug(nearArmCurve, 'rgba(227, 178, 97, 0.85)');

  // Node handles
  const nodeEntries: [CapsuleNodeId, typeof nodes.root][] = Object.entries(nodes) as [
    CapsuleNodeId,
    typeof nodes.root,
  ][];
  for (const [id, n] of nodeEntries) {
    const key = `${frame.direction}:${id}`;
    const active = activeDragKey === key || hoveredNodeKey === key;
    const isElbow = id === 'farElbow' || id === 'nearElbow';
    ctx.beginPath();
    ctx.arc(n.x, n.y, active ? 5.2 : isElbow ? 3.2 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#D4603A' : isElbow ? '#E3B261' : '#0E1617';
    ctx.fill();
    ctx.strokeStyle = active ? '#F7F1E5' : '#52B3A6';
    ctx.lineWidth = active ? 1.8 : 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

export interface RenderCapsuleStageParams {
  ctx: CanvasRenderingContext2D;
  overlayCtx?: CanvasRenderingContext2D | null;
  clearTransparent?: boolean;
  staticCanvas: HTMLCanvasElement | null;
  stickerBuffer: StickerScratchBuffer | null;
  cw: number;
  ch: number;
  dpr: number;
  views: StageViewSlot[];
  ghostFrames: Record<Direction4, CapsuleEvaluatedFrame> | null;
  onionPrevFrames?: Record<Direction4, CapsuleEvaluatedFrame> | null;
  onionNextFrames?: Record<Direction4, CapsuleEvaluatedFrame> | null;
  preset: CapsuleRigPreset;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  useStickerFilter: boolean;
  showGhosts: boolean;
  showSkeleton: boolean;
  debugDepth: boolean;
  solvedDepthByDir: Record<Direction4, SolvedCapsuleDepthResult> | null;
  hoveredNodeKey: string | null;
  activeDragKey: string | null;
  onBeforeOverlayView?: (overlayCtx: CanvasRenderingContext2D, view: StageViewSlot) => void;
}

function drawTintedOnionGhost(
  ctx: CanvasRenderingContext2D,
  onionBuffer: StickerScratchBuffer,
  view: StageViewSlot,
  gFrame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>,
  dpr: number,
  tintHex: string,
  alpha: number
): void {
  const sCtx = onionBuffer.ctx;
  const sz = onionBuffer.sizePx;
  const sc = onionBuffer.pxScale;
  const originX = sz * 0.5;
  const originY = sz * 0.78;

  sCtx.setTransform(1, 0, 0, 1, 0, 0);
  sCtx.clearRect(0, 0, sz, sz);
  sCtx.setTransform(sc * view.mirror, 0, 0, sc, originX, originY);
  drawCapsulePuppetCore(
    sCtx,
    gFrame,
    preset,
    hiddenWithNoShadow(hiddenLayers),
    soloLayers,
    layerOpacity
  );
  sCtx.setTransform(1, 0, 0, 1, 0, 0);
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = tintHex;
  sCtx.fillRect(0, 0, sz, sz);
  sCtx.globalCompositeOperation = 'source-over';

  const drawW = (sz / sc) * view.scale;
  const drawH = (sz / sc) * view.scale;
  const drawX = view.cx - (originX / sc) * view.scale;
  const drawY = view.floorY - (originY / sc) * view.scale;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(onionBuffer.canvas, drawX, drawY, drawW, drawH);
  ctx.restore();
}

export function renderCapsuleStageFrame(params: RenderCapsuleStageParams): void {
  const {
    ctx,
    overlayCtx,
    clearTransparent = false,
    staticCanvas,
    stickerBuffer,
    dpr,
    views,
    ghostFrames,
    onionPrevFrames,
    onionNextFrames,
    preset,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    useStickerFilter,
    showGhosts,
    showSkeleton,
    debugDepth,
    solvedDepthByDir,
    hoveredNodeKey,
    activeDragKey,
    onBeforeOverlayView,
  } = params;

  const hudCtx = overlayCtx ?? ctx;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (clearTransparent) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  } else if (staticCanvas) {
    ctx.drawImage(staticCanvas, 0, 0);
  } else {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  if (overlayCtx) {
    overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
    overlayCtx.clearRect(0, 0, overlayCtx.canvas.width, overlayCtx.canvas.height);
  }

  for (const view of views) {
    const clip = view.clipRect;
    if (clip) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath();
      ctx.rect(clip.x, clip.y, clip.w, clip.h);
      ctx.clip();

      hudCtx.save();
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudCtx.beginPath();
      hudCtx.rect(clip.x, clip.y, clip.w, clip.h);
      hudCtx.clip();
    }

    // Rest-pose ghost silhouette
    if (showGhosts && ghostFrames && stickerBuffer) {
      drawTintedOnionGhost(
        hudCtx,
        stickerBuffer,
        view,
        ghostFrames[view.dir],
        preset,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        dpr,
        '#7DD4C8',
        0.16
      );
    }

    if (onionPrevFrames && stickerBuffer) {
      drawTintedOnionGhost(
        hudCtx,
        stickerBuffer,
        view,
        onionPrevFrames[view.dir],
        preset,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        dpr,
        '#D4603A',
        0.2
      );
    }

    if (onionNextFrames && stickerBuffer) {
      drawTintedOnionGhost(
        hudCtx,
        stickerBuffer,
        view,
        onionNextFrames[view.dir],
        preset,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        dpr,
        '#52B3A6',
        0.2
      );
    }

    // Optional cardstock sticker outline pass
    if (useStickerFilter && stickerBuffer) {
      const sb = stickerBuffer;
      const sCtx = sb.ctx;
      const dCtx = sb.dilatedCtx;
      const sz = sb.sizePx;
      const sc = sb.pxScale;
      const sOriginX = sz * 0.5;
      const sOriginY = sz * 0.78;

      sCtx.setTransform(1, 0, 0, 1, 0, 0);
      sCtx.clearRect(0, 0, sz, sz);
      sCtx.setTransform(sc * view.mirror, 0, 0, sc, sOriginX, sOriginY);
      drawCapsulePuppetCore(
        sCtx,
        view.frame,
        preset,
        hiddenWithNoShadow(hiddenLayers),
        soloLayers,
        layerOpacity
      );

      dCtx.setTransform(1, 0, 0, 1, 0, 0);
      dCtx.clearRect(0, 0, sz, sz);
      dCtx.drawImage(sb.canvas, 0, 0);
      dCtx.globalCompositeOperation = 'source-in';
      dCtx.fillStyle = '#F7F1E5';
      dCtx.fillRect(0, 0, sz, sz);
      dCtx.globalCompositeOperation = 'source-over';

      const drawW = (sz / sc) * view.scale;
      const drawH = (sz / sc) * view.scale;
      const drawX = view.cx - (sOriginX / sc) * view.scale;
      const drawY = view.floorY - (sOriginY / sc) * view.scale;
      const r = 4.2 * view.scale;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        ctx.drawImage(sb.dilatedCanvas, drawX + Math.cos(ang) * r, drawY + Math.sin(ang) * r, drawW, drawH);
      }
      ctx.restore();
    }

    // Main Ligne Claire puppet pass
    ctx.save();
    ctx.setTransform(
      view.scale * view.mirror * dpr,
      0,
      0,
      view.scale * dpr,
      view.cx * dpr,
      view.floorY * dpr
    );
    drawCapsulePuppetCore(ctx, view.frame, preset, hiddenLayers, soloLayers, layerOpacity);
    ctx.restore();

    if (onBeforeOverlayView) {
      onBeforeOverlayView(hudCtx, view);
    }

    if (showSkeleton) {
      hudCtx.save();
      hudCtx.setTransform(
        view.scale * view.mirror * dpr,
        0,
        0,
        view.scale * dpr,
        view.cx * dpr,
        view.floorY * dpr
      );
      drawSkeletonOverlay(hudCtx, view.frame, hoveredNodeKey, activeDragKey);
      hudCtx.restore();
    }

    if (debugDepth && solvedDepthByDir) {
      const depth = solvedDepthByDir[view.dir];
      const bx = view.cx - 52;
      const by = (clip ? clip.y : 0) + 12;
      hudCtx.save();
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudCtx.fillStyle = 'rgba(14, 22, 23, 0.85)';
      hudCtx.strokeStyle = 'rgba(82, 179, 166, 0.45)';
      hudCtx.lineWidth = 1;
      hudCtx.beginPath();
      hudCtx.roundRect(bx, by, 108, 18, 4);
      hudCtx.fill();
      hudCtx.stroke();
      hudCtx.font = '600 9.5px ui-monospace, monospace';
      hudCtx.fillStyle = '#8AE0D4';
      hudCtx.textAlign = 'center';
      hudCtx.fillText(
        `${depth.ordered.length} active · ${depth.culled.size} culled`,
        bx + 54,
        by + 12
      );
      hudCtx.restore();
    }

    if (clip) {
      hudCtx.restore();
      ctx.restore();
    }
  }
}

export interface RenderCapsulePuppetOptions {
  originX?: number;
  originY?: number;
  scale?: number;
  dpr?: number;
  clear?: boolean;
  includeShadow?: boolean;
  useStickerFilter?: boolean;
  stickerColor?: string;
  stickerRadius?: number;
  stickerBuffer?: StickerScratchBuffer | null;
  hiddenLayers?: Set<CapsuleLayerId>;
  soloLayers?: Set<CapsuleLayerId>;
  layerOpacity?: Partial<Record<CapsuleLayerId, number>>;
}

export function renderCapsulePuppetToContext(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  options: RenderCapsulePuppetOptions = {}
): void {
  const dpr = options.dpr ?? 1;
  const scale = options.scale ?? 1;
  const logicalW = ctx.canvas.width / dpr;
  const logicalH = ctx.canvas.height / dpr;
  const originX = options.originX ?? logicalW * 0.5;
  const originY = options.originY ?? logicalH - 28;
  const clear = options.clear ?? true;
  const includeShadow = options.includeShadow ?? true;

  if (clear) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  const baseHidden = options.hiddenLayers ?? EMPTY_LAYER_SET;
  const hiddenLayers = includeShadow ? baseHidden : hiddenWithNoShadow(baseHidden);
  const soloLayers = options.soloLayers ?? EMPTY_LAYER_SET;
  const layerOpacity: Record<CapsuleLayerId, number> = options.layerOpacity
    ? { ...FULL_LAYER_OPACITY, ...options.layerOpacity }
    : FULL_LAYER_OPACITY;

  if (options.useStickerFilter && options.stickerBuffer) {
    const sb = options.stickerBuffer;
    const sCtx = sb.ctx;
    const dCtx = sb.dilatedCtx;
    const sz = sb.sizePx;
    const sc = sb.pxScale;
    const sOriginX = sz * 0.5;
    const sOriginY = sz * 0.78;

    sCtx.setTransform(1, 0, 0, 1, 0, 0);
    sCtx.clearRect(0, 0, sz, sz);
    sCtx.setTransform(sc * frame.mirrorX, 0, 0, sc, sOriginX, sOriginY);
    drawCapsulePuppetCore(
      sCtx,
      frame,
      preset,
      hiddenWithNoShadow(hiddenLayers),
      soloLayers,
      layerOpacity
    );

    dCtx.setTransform(1, 0, 0, 1, 0, 0);
    dCtx.clearRect(0, 0, sz, sz);
    dCtx.drawImage(sb.canvas, 0, 0);
    dCtx.globalCompositeOperation = 'source-in';
    dCtx.fillStyle = options.stickerColor ?? '#F7F1E5';
    dCtx.fillRect(0, 0, sz, sz);
    dCtx.globalCompositeOperation = 'source-over';

    const drawW = (sz / sc) * scale;
    const drawH = (sz / sc) * scale;
    const drawX = originX - (sOriginX / sc) * scale;
    const drawY = originY - (sOriginY / sc) * scale;
    const r = (options.stickerRadius ?? 4.2) * scale;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2;
      ctx.drawImage(
        sb.dilatedCanvas,
        drawX + Math.cos(ang) * r,
        drawY + Math.sin(ang) * r,
        drawW,
        drawH
      );
    }
    ctx.restore();
  }

  ctx.save();
  ctx.setTransform(
    scale * frame.mirrorX * dpr,
    0,
    0,
    scale * dpr,
    originX * dpr,
    originY * dpr
  );
  drawCapsulePuppetCore(ctx, frame, preset, hiddenLayers, soloLayers, layerOpacity);
  ctx.restore();
}
