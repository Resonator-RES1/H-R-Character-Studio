import { computeBodyAdaptationFrame } from './bodyAdaptation';
import {
  clamp,
  computeBentArmGeometry,
  computeCapsuleContour,
  computeCapsuleMetrics,
  computeStubFootLocalGeometry,
  getCapsuleHalfWidthAtY,
  type CapsuleGeometryMetrics,
} from './capsuleEngine';
export { getCapsuleHalfWidthAtY };
import {
  DIRECTION_META,
  LIGNE_CLAIRE_INK_HEX,
  PUPPET_LIGHTING_RIG_PALETTES,
  PUPPET_MIN_DETAIL_GAUGE,
} from './constants';
import { drawExpressionTell, drawExpressiveFace } from './expressionRenderer';
import {
  applyCrownAnchoredHairShear,
  drawLayeredLongCurtainHair,
} from './hairFlowRenderer';
import {
  applyHairSkullFrame,
  drawHatRimContactShadow,
  drawUnifiedScalpBridge,
  solveHairRig,
} from './hairEngine';
import {
  drawExtendedApron,
  drawExtendedEyewear,
  drawExtendedFace,
  drawExtendedGarment,
  drawExtendedHairBack,
  drawExtendedHairFront,
  drawExtendedHeadwear,
  drawExtendedProp,
  drawExtendedScarfOrBag,
  drawFrontHairDetail,
  drawHairSheenAndStrands,
  type ExtendedPatternHelpers,
} from './wardrobeExtendedRenderer';
import {
  drawAtelierApron,
  drawAtelierEyewear,
  drawAtelierFace,
  drawAtelierGarment,
  drawAtelierHairBack,
  drawAtelierHairFront,
  drawAtelierHeadwear,
  drawAtelierProp,
  drawAtelierScarfOrBag,
  drawFootwearOverlay,
} from './wardrobeAtelierRenderer';
import {
  drawHairAccessories,
  drawHairExtensions,
  drawHairSideLocks,
} from './hairLayerRenderer';
import {
  drawFaceDetail,
  drawFacialHair,
  drawLegwearOverlay,
  drawNeckwear,
  drawOuterwear,
  drawWaistBelt,
  drawWristwear,
} from './wardrobeMultiPartRenderer';
import {
  drawAllAgesApron,
  drawAllAgesEyewear,
  drawAllAgesFootwear,
  drawAllAgesGarment,
  drawAllAgesHairBack,
  drawAllAgesHairFront,
  drawAllAgesHeadwear,
  drawAllAgesProp,
  drawAllAgesScarfOrBag,
} from './wardrobeAllAgesRenderer';
import type {
  ActiveViewFilter,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsuleRigPreset,
  ColorMediumId,
  Direction4,
  MannequinFinishId,
  PropStyleId,
  PuppetLightingPassResult,
  PuppetRenderContext,
  PuppetStudioLightingConfig,
  SolvedCapsuleDepthResult,
  VectorPatternId,
  WristwearStyleId,
} from './types';

export interface StageViewSlot {
  dir: Direction4;
  cx: number;
  floorY: number;
  scale: number;
  mirror: 1 | -1;
  frame: CapsuleEvaluatedFrame;
}

export interface StickerScratchBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dilatedCanvas: HTMLCanvasElement;
  dilatedCtx: CanvasRenderingContext2D;
  sizePx: number;
  pxScale: number;
}

interface PatternBank {
  woolGrain: CanvasPattern | null;
  ribbedKnit: CanvasPattern | null;
  stripedCotton: CanvasPattern | null;
  wovenCanvas: CanvasPattern | null;
  pastelGrain: CanvasPattern | null;
  watercolorWash: CanvasPattern | null;
  oilImpasto: CanvasPattern | null;
  copicStroke: CanvasPattern | null;
}

let cachedPatterns: PatternBank | null = null;
let activeRenderMedium: ColorMediumId = 'felted_wool';

/** Deterministic seeded PRNG so felted wool grain is 100% reproducible without Math.random() */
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

function getPatternBank(targetCtx: CanvasRenderingContext2D): PatternBank {
  if (cachedPatterns) return cachedPatterns;

  // 1. Tactile Needle-Felted Wool micro-fiber & cloudy mottling grain (128x128 seamless tile matching Anchor 2)
  const woolCanvas = document.createElement('canvas');
  woolCanvas.width = 128;
  woolCanvas.height = 128;
  const wCtx = woolCanvas.getContext('2d');
  if (wCtx) {
    const rand = mulberry32(41907);
    // Soft organic felt tonal mottling (gentle warm sheen without chalky white blotches on dark fabrics)
    for (let i = 0; i < 40; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const rad = 7 + rand() * 12;
      const isWarmLight = rand() > 0.48;
      const g = wCtx.createRadialGradient(x, y, 0.5, x, y, rad);
      if (isWarmLight) {
        g.addColorStop(0, 'rgba(255, 251, 242, 0.044)');
        g.addColorStop(1, 'rgba(255, 251, 242, 0)');
      } else {
        g.addColorStop(0, 'rgba(98, 68, 44, 0.048)');
        g.addColorStop(1, 'rgba(98, 68, 44, 0)');
      }
      wCtx.fillStyle = g;
      wCtx.beginPath();
      wCtx.arc(x, y, rad, 0, Math.PI * 2);
      wCtx.fill();
    }
    // Fine dense wool nap stipple
    for (let i = 0; i < 300; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 0.65 + rand() * 1.15;
      const light = rand() > 0.5;
      wCtx.fillStyle = light ? 'rgba(255, 250, 240, 0.036)' : 'rgba(78, 52, 34, 0.038)';
      wCtx.beginPath();
      wCtx.arc(x, y, r, 0, Math.PI * 2);
      wCtx.fill();
    }
    // Delicate intersecting needle-felted wool micro-fibers
    wCtx.lineCap = 'round';
    for (let i = 0; i < 340; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const len = 1.9 + rand() * 3.2;
      const ang = rand() * Math.PI * 2;
      const bend = (rand() - 0.5) * 0.85;
      wCtx.strokeStyle = rand() > 0.46 ? 'rgba(84, 56, 36, 0.048)' : 'rgba(255, 250, 242, 0.046)';
      wCtx.lineWidth = 0.5 + rand() * 0.28;
      wCtx.beginPath();
      wCtx.moveTo(x, y);
      wCtx.quadraticCurveTo(
        x + Math.cos(ang + bend) * len * 0.5,
        y + Math.sin(ang + bend) * len * 0.5,
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      wCtx.stroke();
    }
  }

  // 2. Cozy Ribbed Knit vertical stitches with subtle yarn twist
  const knitCanvas = document.createElement('canvas');
  knitCanvas.width = 12;
  knitCanvas.height = 12;
  const kCtx = knitCanvas.getContext('2d');
  if (kCtx) {
    kCtx.strokeStyle = 'rgba(68, 46, 32, 0.13)';
    kCtx.lineWidth = 1.05;
    kCtx.beginPath();
    kCtx.moveTo(3, 0);
    kCtx.lineTo(3, 12);
    kCtx.moveTo(9, 0);
    kCtx.lineTo(9, 12);
    kCtx.stroke();
    kCtx.strokeStyle = 'rgba(255, 251, 242, 0.16)';
    kCtx.lineWidth = 0.9;
    kCtx.beginPath();
    kCtx.moveTo(6, 0);
    kCtx.lineTo(6, 12);
    kCtx.stroke();
    kCtx.strokeStyle = 'rgba(68, 46, 32, 0.07)';
    kCtx.lineWidth = 0.75;
    kCtx.beginPath();
    kCtx.moveTo(1.5, 4);
    kCtx.lineTo(3, 6);
    kCtx.lineTo(4.5, 4);
    kCtx.moveTo(7.5, 10);
    kCtx.lineTo(9, 12);
    kCtx.lineTo(10.5, 10);
    kCtx.stroke();
  }

  // 3. Striped Cotton horizontal café weave
  const stripeCanvas = document.createElement('canvas');
  stripeCanvas.width = 16;
  stripeCanvas.height = 10;
  const sCtx = stripeCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = 'rgba(64, 42, 30, 0.085)';
    sCtx.fillRect(0, 0, 16, 2.0);
    sCtx.fillStyle = 'rgba(255, 250, 242, 0.14)';
    sCtx.fillRect(0, 5, 16, 1.5);
  }

  // 4. Soft Woven Linen/Canvas café apron texture
  const canvasTex = document.createElement('canvas');
  canvasTex.width = 12;
  canvasTex.height = 12;
  const cCtx = canvasTex.getContext('2d');
  if (cCtx) {
    cCtx.strokeStyle = 'rgba(64, 42, 30, 0.08)';
    cCtx.lineWidth = 0.8;
    cCtx.beginPath();
    cCtx.moveTo(0, 4);
    cCtx.lineTo(12, 4);
    cCtx.moveTo(4, 0);
    cCtx.lineTo(4, 12);
    cCtx.stroke();
    cCtx.fillStyle = 'rgba(255, 250, 242, 0.09)';
    cCtx.fillRect(7, 7, 2.4, 2.4);
  }

  // 5. Pastel Chalk dusty paper tooth (72x72 deterministic grain)
  const pastelCanvas = document.createElement('canvas');
  pastelCanvas.width = 72;
  pastelCanvas.height = 72;
  const pCtx = pastelCanvas.getContext('2d');
  if (pCtx) {
    const rand = mulberry32(99103);
    for (let i = 0; i < 340; i++) {
      const x = rand() * 72;
      const y = rand() * 72;
      const r = 0.7 + rand() * 1.6;
      pCtx.fillStyle = rand() > 0.35 ? 'rgba(255, 250, 245, 0.14)' : 'rgba(92, 68, 56, 0.055)';
      pCtx.beginPath();
      pCtx.arc(x, y, r, 0, Math.PI * 2);
      pCtx.fill();
    }
  }

  // 6. Watercolor Wash cold-press granulation & luminous pigment bloom (96x96)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 96;
  waterCanvas.height = 96;
  const wcCtx = waterCanvas.getContext('2d');
  if (wcCtx) {
    const rand = mulberry32(55217);
    for (let i = 0; i < 18; i++) {
      const x = rand() * 96;
      const y = rand() * 96;
      const rad = 10 + rand() * 18;
      const g = wcCtx.createRadialGradient(x, y, 1, x, y, rad);
      if (i % 2 === 0) {
        g.addColorStop(0, 'rgba(255, 252, 246, 0.14)');
        g.addColorStop(0.75, 'rgba(255, 252, 246, 0.02)');
        g.addColorStop(1, 'rgba(72, 54, 48, 0.07)');
      } else {
        g.addColorStop(0, 'rgba(64, 52, 68, 0.075)');
        g.addColorStop(1, 'rgba(64, 52, 68, 0)');
      }
      wcCtx.fillStyle = g;
      wcCtx.beginPath();
      wcCtx.arc(x, y, rad, 0, Math.PI * 2);
      wcCtx.fill();
    }
  }

  // 7. Oil Painting directional bristle impasto & linen weave (64x64)
  const oilCanvas = document.createElement('canvas');
  oilCanvas.width = 64;
  oilCanvas.height = 64;
  const oCtx = oilCanvas.getContext('2d');
  if (oCtx) {
    const rand = mulberry32(77319);
    oCtx.lineCap = 'round';
    for (let i = 0; i < 65; i++) {
      const x = rand() * 64;
      const y = rand() * 64;
      const len = 8 + rand() * 12;
      const ang = -0.58 + (rand() - 0.5) * 0.28;
      oCtx.strokeStyle = rand() > 0.48 ? 'rgba(255, 246, 232, 0.10)' : 'rgba(32, 20, 14, 0.11)';
      oCtx.lineWidth = 1.6 + rand() * 1.8;
      oCtx.beginPath();
      oCtx.moveTo(x, y);
      oCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      oCtx.stroke();
    }
  }

  // 8. Copic Marker clean alcohol-ink directional sheen bands (48x48)
  const copicCanvas = document.createElement('canvas');
  copicCanvas.width = 48;
  copicCanvas.height = 48;
  const cpCtx = copicCanvas.getContext('2d');
  if (cpCtx) {
    cpCtx.fillStyle = 'rgba(255, 255, 255, 0.055)';
    cpCtx.fillRect(0, 0, 18, 48);
    cpCtx.fillStyle = 'rgba(42, 34, 48, 0.035)';
    cpCtx.fillRect(24, 0, 10, 48);
  }

  cachedPatterns = {
    woolGrain: targetCtx.createPattern(woolCanvas, 'repeat'),
    ribbedKnit: targetCtx.createPattern(knitCanvas, 'repeat'),
    stripedCotton: targetCtx.createPattern(stripeCanvas, 'repeat'),
    wovenCanvas: targetCtx.createPattern(canvasTex, 'repeat'),
    pastelGrain: targetCtx.createPattern(pastelCanvas, 'repeat'),
    watercolorWash: targetCtx.createPattern(waterCanvas, 'repeat'),
    oilImpasto: targetCtx.createPattern(oilCanvas, 'repeat'),
    copicStroke: targetCtx.createPattern(copicCanvas, 'repeat'),
  };
  return cachedPatterns;
}

export function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = clamp(((num >> 16) & 255) + delta, 0, 255);
  const g = clamp(((num >> 8) & 255) + delta, 0, 255);
  const b = clamp((num & 255) + delta, 0, 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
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
    // Lift softly toward warm chalk paper (#F8F2EA)
    r = Math.round(r * 0.74 + 248 * 0.26);
    g = Math.round(g * 0.74 + 242 * 0.26);
    b = Math.round(b * 0.74 + 234 * 0.26);
  } else if (medium === 'watercolor') {
    // Luminous cold-press translucency lift
    r = Math.round(r * 0.85 + 250 * 0.15);
    g = Math.round(g * 0.85 + 246 * 0.15);
    b = Math.round(b * 0.85 + 240 * 0.15);
  } else if (medium === 'oil_painting') {
    // Rich deepened impasto pigment with gentle saturation boost
    const avg = (r + g + b) / 3;
    r = clamp(Math.round((avg + (r - avg) * 1.12) * 0.91), 0, 255);
    g = clamp(Math.round((avg + (g - avg) * 1.12) * 0.90), 0, 255);
    b = clamp(Math.round((avg + (b - avg) * 1.12) * 0.90), 0, 255);
  } else if (medium === 'copic_marker') {
    // Crisp alcohol-marker saturation boost
    const avg = (r + g + b) / 3;
    r = clamp(Math.round(avg + (r - avg) * 1.18 + 4), 0, 255);
    g = clamp(Math.round(avg + (g - avg) * 1.18 + 4), 0, 255);
    b = clamp(Math.round(avg + (b - avg) * 1.18 + 4), 0, 255);
  }

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

let activeLightingPass: PuppetLightingPassResult | null = null;

function parseRgbHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [214, 205, 192];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${(
    (1 << 24) +
    (clamp(Math.round(r), 0, 255) << 16) +
    (clamp(Math.round(g), 0, 255) << 8) +
    clamp(Math.round(b), 0, 255)
  )
    .toString(16)
    .slice(1)}`;
}

function blendHex(baseHex: string, tintHex: string, alpha: number): string {
  const t = clamp(alpha, 0, 1);
  if (t <= 0.001) return baseHex;
  const [r1, g1, b1] = parseRgbHex(baseHex);
  const [r2, g2, b2] = parseRgbHex(tintHex);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function scaleHexBrightness(hex: string, gain: number): string {
  if (Math.abs(gain - 1) <= 0.005) return hex;
  const [r, g, b] = parseRgbHex(hex);
  return rgbToHex(r * gain, g * gain, b * gain);
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseRgbHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/**
 * World Mode Sticker Border invariant (Domain 4):
 * Automatically disables white/cream die-cut Sticker Borders whenever rendering
 * or exporting characters for the 3D world (`world_3d`). Sticker borders remain
 * available strictly for `portrait_ui` renders.
 */
export function resolveEffectiveStickerEnabled(
  requested: boolean,
  renderContext: PuppetRenderContext = 'portrait_ui'
): boolean {
  if (renderContext === 'world_3d') return false;
  return Boolean(requested);
}

/**
 * Pure, deterministic evaluator mapping the shared Studio Lighting & Shader config
 * into non-destructive 2D/3D puppet shading, Ligne Claire micro-noise clamping,
 * Tier 1 espresso ink parity, directional rim/shade vectors, and sun-aligned foot shadows.
 */
export function evaluatePuppetLightingPass(
  lighting?: PuppetStudioLightingConfig | null
): PuppetLightingPassResult {
  const shaderMode = lighting?.shaderMode ?? 'ligne_claire';
  const presetId = lighting?.presetId ?? 'golden_hour';
  const palette = PUPPET_LIGHTING_RIG_PALETTES[presetId] ?? PUPPET_LIGHTING_RIG_PALETTES.golden_hour;

  const azDeg = lighting?.keyAzimuthDeg ?? 28;
  const elDeg = clamp(lighting?.keyElevationDeg ?? 44, 15, 82);
  const azRad = (azDeg * Math.PI) / 180;
  const elRad = (elDeg * Math.PI) / 180;

  const sunDirX = Number(Math.sin(azRad).toFixed(4));
  const sunDirY = Number((-Math.sin(elRad)).toFixed(4));

  // Lower sun elevation stretches ground cast shadow smoothly opposite the key light
  const lowSunFactor = 1 - Math.sin(elRad);
  const shadowReach = (8 + lowSunFactor * 20) * (lighting?.shadowsEnabled === false ? 0 : 1);
  const shadowOffsetX = Number((-sunDirX * shadowReach).toFixed(2));
  const shadowOffsetY = Number((Math.cos(azRad) * lowSunFactor * 3.2).toFixed(2));
  const shadowStretchX = Number((1 + lowSunFactor * 0.42).toFixed(3));

  const isLigneClaire = shaderMode === 'ligne_claire';
  const isClayMatte = shaderMode === 'clay_matte';
  const isToon = shaderMode === 'storybook_toon';
  const isPbr = shaderMode === 'studio_pbr';

  const exposure = clamp(lighting?.exposure ?? 0.94, 0.5, 1.6);
  const exposureGain = Number(clamp(0.74 + exposure * 0.28, 0.82, 1.24).toFixed(3));
  const rimScale = clamp(lighting?.rimScale ?? 1.0, 0, 2.0);
  const keyInt = clamp(lighting?.keyIntensity ?? 1.9, 0.3, 3.2);
  const rimInt = clamp(lighting?.rimIntensity ?? 0.48, 0.0, 1.8);

  const rimAlpha = Number(
    clamp(
      (isLigneClaire ? 0.22 : isToon ? 0.34 : isPbr ? 0.42 : isClayMatte ? 0.26 : 0.32) *
        (0.55 + rimInt * 0.55) *
        (0.5 + rimScale * 0.5),
      0.04,
      0.56
    ).toFixed(3)
  );

  const shadeAlpha = Number(
    clamp(
      (isLigneClaire ? 0.14 : isToon ? 0.24 : isClayMatte ? 0.22 : 0.2) *
        (0.65 + (keyInt / 2.2) * 0.35),
      0.08,
      0.34
    ).toFixed(3)
  );

  const ambientAlpha = Number(
    clamp(palette.ambientStrength * (isLigneClaire ? 0.85 : 1.0), 0.0, 0.28).toFixed(3)
  );

  return {
    shaderMode,
    presetId,
    flattenMicroNoise: isLigneClaire || isClayMatte,
    suppressSpecularAndHalo: isLigneClaire || isClayMatte,
    isClayMatte,
    inkHexOverride: isLigneClaire ? LIGNE_CLAIRE_INK_HEX : null,
    sunDirX,
    sunDirY,
    shadowOffsetX,
    shadowOffsetY,
    shadowStretchX,
    shadowAlpha: lighting?.shadowsEnabled === false ? 0 : isLigneClaire ? 0.34 : 0.4,
    rimHex: palette.rimHex,
    rimAlpha,
    shadeHex: palette.shadeHex,
    shadeAlpha,
    ambientHex: palette.ambientHex,
    ambientAlpha,
    exposureGain,
    toonBands: Math.round(clamp(lighting?.toonBands ?? 3, 2, 5)),
    roughnessScale: clamp(lighting?.roughnessScale ?? 1.0, 0.35, 1.6),
    rimScale,
    warmLampIntensity: clamp(lighting?.warmLampIntensity ?? 1.2, 0, 10),
    showInkLines: lighting?.showInkLines !== false,
  };
}

let characterShadeCanvas: HTMLCanvasElement | null = null;
let characterShadeCtx: CanvasRenderingContext2D | null = null;

function ensureCharacterShadeScratch(widthPx: number, heightPx: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const w = Math.max(128, Math.min(2048, Math.ceil(widthPx)));
  const h = Math.max(128, Math.min(2048, Math.ceil(heightPx)));
  if (!characterShadeCanvas) {
    characterShadeCanvas = document.createElement('canvas');
    characterShadeCtx = characterShadeCanvas.getContext('2d');
  }
  if (!characterShadeCtx) return null;
  if (characterShadeCanvas.width < w || characterShadeCanvas.height < h) {
    characterShadeCanvas.width = Math.max(characterShadeCanvas.width, w);
    characterShadeCanvas.height = Math.max(characterShadeCanvas.height, h);
  }
  return { canvas: characterShadeCanvas, ctx: characterShadeCtx };
}

/**
 * Unified Silhouette-Locked Character Shader Pass (synced to StudioLightingShaderConfig):
 * Applies cohesive directional cel / toon / PBR / gouache / clay lighting across ALL
 * assembled character layers (hat, hair, face, shirt, apron, arms, prop, shoes) so the
 * character reacts to the exact same lighting rig & shader mode as Buildings & Props.
 */
function applyUnifiedCharacterShaderPass(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  pass: PuppetLightingPassResult
): void {
  const m = computeCapsuleMetrics(preset.proportions);
  const com = frame.nodes.bodyCom;
  const halfW = Math.max(m.baseHalfW, m.topHalfW, 42) + 26;
  const topY = com.y + m.crownLocalY - 46;
  const botY = Math.max(com.y + m.bottomLocalY + 26, 16);
  const midY = (topY + botY) * 0.5;
  const halfH = Math.max(60, (botY - topY) * 0.55);

  const sunX = pass.sunDirX * frame.mirrorX;
  const sunY = pass.sunDirY;
  const len = Math.hypot(sunX, sunY * 0.55) || 1;
  const nx = sunX / len;
  const ny = (sunY * 0.55) / len;

  // Gradient spans from sunlit edge -> shadow flank along the exact projected sun vector
  const x0 = nx * halfW * 1.05;
  const y0 = midY + ny * halfH * 0.85;
  const x1 = -nx * halfW * 1.05;
  const y1 = midY - ny * halfH * 0.85;

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  if (pass.shaderMode === 'ligne_claire') {
    // Cozy Ligne Claire lighting wrap matching Hearth & Roast café & Spec 1/3:
    // gentle sunlit warm cream highlight on the key side + soft warm-taupe shadow rim on the away flank.
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0.0, hexToRgba(pass.rimHex, clamp(pass.rimAlpha * 0.42, 0.03, 0.14)));
    grad.addColorStop(0.32, hexToRgba(pass.rimHex, 0));
    grad.addColorStop(0.66, hexToRgba(pass.shadeHex, 0));
    grad.addColorStop(0.84, hexToRgba(pass.shadeHex, clamp(pass.shadeAlpha * 0.48, 0.04, 0.12)));
    grad.addColorStop(1.0, hexToRgba(pass.shadeHex, clamp(pass.shadeAlpha * 0.78, 0.07, 0.18)));
    ctx.fillStyle = grad;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  } else if (pass.shaderMode === 'storybook_toon') {
    // Stepped cel bands synchronized with Buildings & Props ToonMaterial `toonBands` (2..5)
    const bands = clamp(pass.toonBands, 2, 5);
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0.0, hexToRgba(pass.rimHex, clamp(pass.rimAlpha * 0.65, 0.06, 0.28)));
    for (let b = 1; b < bands; b++) {
      const stop = b / bands;
      const t = (b - 0.5) / Math.max(1, bands - 1);
      if (t < 0.42) {
        const a = (1 - t / 0.42) * pass.rimAlpha * 0.35;
        grad.addColorStop(clamp(stop - 0.015, 0, 1), hexToRgba(pass.rimHex, a));
        grad.addColorStop(clamp(stop + 0.015, 0, 1), hexToRgba(pass.shadeHex, 0));
      } else {
        const a = ((t - 0.42) / 0.58) * pass.shadeAlpha * 1.25;
        grad.addColorStop(clamp(stop - 0.015, 0, 1), hexToRgba(pass.shadeHex, Math.max(0, a - 0.06)));
        grad.addColorStop(clamp(stop + 0.015, 0, 1), hexToRgba(pass.shadeHex, clamp(a, 0.05, 0.32)));
      }
    }
    grad.addColorStop(1.0, hexToRgba(pass.shadeHex, clamp(pass.shadeAlpha * 1.4, 0.14, 0.34)));
    ctx.fillStyle = grad;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  } else if (pass.shaderMode === 'studio_pbr') {
    // Smooth cylindrical PBR wrap diffuse + roughness-scaled specular highlight ridge
    const tight = clamp(1.15 - pass.roughnessScale * 0.45, 0.28, 0.85);
    const wrap = ctx.createLinearGradient(x0, y0, x1, y1);
    wrap.addColorStop(0.0, hexToRgba(pass.rimHex, clamp(pass.rimAlpha * 0.62, 0.06, 0.3)));
    wrap.addColorStop(0.32, hexToRgba(pass.rimHex, 0));
    wrap.addColorStop(0.55, hexToRgba(pass.shadeHex, 0));
    wrap.addColorStop(1.0, hexToRgba(pass.shadeHex, clamp(pass.shadeAlpha * 1.28, 0.12, 0.32)));
    ctx.fillStyle = wrap;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);

    const spec = ctx.createRadialGradient(
      nx * halfW * 0.38,
      midY + ny * halfH * 0.32,
      2,
      nx * halfW * 0.38,
      midY + ny * halfH * 0.32,
      halfW * (1.25 - tight * 0.55)
    );
    spec.addColorStop(0, `rgba(255, 252, 244, ${(0.22 * tight).toFixed(3)})`);
    spec.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = spec;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  } else if (pass.shaderMode === 'gouache_phong') {
    // Soft painterly Blinn-Phong roll-off
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0.0, hexToRgba(pass.rimHex, clamp(pass.rimAlpha * 0.52, 0.05, 0.24)));
    grad.addColorStop(0.36, hexToRgba(pass.rimHex, 0));
    grad.addColorStop(0.58, hexToRgba(pass.shadeHex, 0));
    grad.addColorStop(1.0, hexToRgba(pass.shadeHex, clamp(pass.shadeAlpha * 1.05, 0.08, 0.26)));
    ctx.fillStyle = grad;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  } else {
    // clay_matte: crisp sculptural neutral directional form pass
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0.0, 'rgba(255, 250, 242, 0.22)');
    grad.addColorStop(0.4, 'rgba(255, 250, 242, 0)');
    grad.addColorStop(0.6, 'rgba(38, 34, 30, 0)');
    grad.addColorStop(1.0, 'rgba(38, 34, 30, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  }

  // Warm sconce/hearth bounce tint mirroring Buildings & Props warm lamps
  if (pass.warmLampIntensity > 0.35) {
    const warmA = clamp(pass.warmLampIntensity * 0.018, 0, 0.14);
    const bounce = ctx.createRadialGradient(
      -nx * halfW * 0.65,
      botY - 12,
      4,
      -nx * halfW * 0.65,
      botY - 12,
      halfW * 1.45
    );
    bounce.addColorStop(0, `rgba(255, 196, 118, ${warmA.toFixed(3)})`);
    bounce.addColorStop(1, 'rgba(255, 196, 118, 0)');
    ctx.fillStyle = bounce;
    ctx.fillRect(-halfW * 2.2, topY - 40, halfW * 4.4, botY - topY + 80);
  }

  ctx.restore();
}

function drawShadedCapsulePuppet(
  targetCtx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  patterns: PatternBank,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>,
  lightingConfig: PuppetStudioLightingConfig | null | undefined,
  transform: { scale: number; mirror: 1 | -1; originX: number; originY: number; dpr: number }
): void {
  const { scale, mirror, originX, originY, dpr } = transform;
  if (!lightingConfig) {
    targetCtx.save();
    targetCtx.setTransform(scale * mirror * dpr, 0, 0, scale * dpr, originX * dpr, originY * dpr);
    drawCapsulePuppetCore(targetCtx, frame, preset, patterns, hiddenLayers, soloLayers, layerOpacity, null);
    targetCtx.restore();
    return;
  }

  const pass = evaluatePuppetLightingPass(lightingConfig);
  const scratchW = Math.ceil(360 * scale * dpr);
  const scratchH = Math.ceil(400 * scale * dpr);
  const scratch = ensureCharacterShadeScratch(scratchW, scratchH);

  // Fallback directly if offscreen canvas unavailable (e.g. headless Node environment)
  if (!scratch) {
    targetCtx.save();
    targetCtx.setTransform(scale * mirror * dpr, 0, 0, scale * dpr, originX * dpr, originY * dpr);
    drawCapsulePuppetCore(targetCtx, frame, preset, patterns, hiddenLayers, soloLayers, layerOpacity, lightingConfig);
    targetCtx.restore();
    return;
  }

  // 1. Draw L01 ground & directional sun-cast shadow directly onto target floor
  const shadowOnlySolo = new Set<CapsuleLayerId>(['L01']);
  if (!hiddenLayers.has('L01') && (soloLayers.size === 0 || soloLayers.has('L01'))) {
    targetCtx.save();
    targetCtx.setTransform(scale * mirror * dpr, 0, 0, scale * dpr, originX * dpr, originY * dpr);
    drawCapsulePuppetCore(targetCtx, frame, preset, patterns, hiddenLayers, shadowOnlySolo, layerOpacity, lightingConfig);
    targetCtx.restore();
  }

  // 2. Render assembled character layers (L02..L12) into clean scratch buffer
  const sOriginX = scratchW * 0.5;
  const sOriginY = scratchH * 0.78;
  const sCtx = scratch.ctx;
  sCtx.save();
  sCtx.setTransform(1, 0, 0, 1, 0, 0);
  sCtx.clearRect(0, 0, scratchW, scratchH);
  sCtx.setTransform(scale * mirror * dpr, 0, 0, scale * dpr, sOriginX, sOriginY);
  const charPatterns = getPatternBank(sCtx);
  drawCapsulePuppetCore(
    sCtx,
    frame,
    preset,
    charPatterns,
    hiddenWithNoShadow(hiddenLayers),
    soloLayers,
    layerOpacity,
    lightingConfig
  );

  // 3. Apply unified silhouette-locked shader pass driven by shared StudioLightingShaderConfig
  applyUnifiedCharacterShaderPass(sCtx, frame, preset, pass);
  sCtx.restore();

  // 4. Blit shaded character precisely onto target canvas over L01 ground shadow
  targetCtx.save();
  targetCtx.setTransform(1, 0, 0, 1, 0, 0);
  targetCtx.drawImage(
    scratch.canvas,
    0,
    0,
    scratchW,
    scratchH,
    originX * dpr - sOriginX,
    originY * dpr - sOriginY,
    scratchW,
    scratchH
  );
  targetCtx.restore();
}

function resolveColor(
  hex: string,
  finish: MannequinFinishId,
  greyFallback: string,
  medium: ColorMediumId = 'felted_wool',
  isInkChannel = false
): string {
  if (finish === 'GREYSCALE_STUDY') return greyFallback;
  if (isInkChannel) {
    if (activeLightingPass?.inkHexOverride) return activeLightingPass.inkHexOverride;
    return applyMediumToHex(hex, 'felted_wool');
  }
  if (activeLightingPass?.isClayMatte) {
    // Map greyscale tonal weight into warm studio clay sculpture range
    const [gr] = parseRgbHex(greyFallback);
    const norm = clamp(gr / 255, 0.22, 0.92);
    const clayBase = rgbToHex(
      138 + norm * 96,
      128 + norm * 92,
      115 + norm * 84
    );
    return scaleHexBrightness(
      blendHex(clayBase, activeLightingPass.ambientHex, activeLightingPass.ambientAlpha * 0.45),
      activeLightingPass.exposureGain
    );
  }
  const effectiveMedium: ColorMediumId = activeLightingPass?.flattenMicroNoise
    ? 'felted_wool'
    : medium;
  let color = applyMediumToHex(hex, effectiveMedium);
  if (activeLightingPass) {
    color = blendHex(color, activeLightingPass.ambientHex, activeLightingPass.ambientAlpha);
    color = scaleHexBrightness(color, activeLightingPass.exposureGain);
  }
  return color;
}

function applyPatternOverlay(
  _ctx: CanvasRenderingContext2D,
  _patternId: VectorPatternId,
  _finish: MannequinFinishId,
  _patterns: PatternBank
): void {
  // Clean untextured color-only character surfaces (zero stripes, ribs, weaves, grain, or wash lines)
  return;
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

/** Static blueprint studio backdrop + isometric ground ellipses (cached between frames) */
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
  const { cw, ch, dpr, isGrid2x2, isSitting, activeView, views, floorY, crownY, seatY, capsuleHeightLabel } =
    params;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Deep-pine atelier drafting mat with soft central lighting pool
  const bg = ctx.createRadialGradient(
    cw * 0.5,
    ch * 0.43,
    Math.min(cw, ch) * 0.06,
    cw * 0.5,
    ch * 0.5,
    Math.max(cw, ch) * 0.78
  );
  bg.addColorStop(0, '#182C2B');
  bg.addColorStop(0.45, '#122121');
  bg.addColorStop(1, '#0A1313');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  // Dual-tier dark green drafting grid (minor 24px, major 96px)
  const minor = 24;
  const major = minor * 4;
  const offsetX = Math.round((cw % major) * 0.5);
  const offsetY = Math.round((ch % major) * 0.5);

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(88, 186, 168, 0.05)';
  ctx.beginPath();
  for (let x = offsetX % minor; x <= cw; x += minor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, ch);
  }
  for (let y = offsetY % minor; y <= ch; y += minor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(cw, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(92, 194, 174, 0.105)';
  ctx.beginPath();
  for (let x = offsetX % major; x <= cw; x += major) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, ch);
  }
  for (let y = offsetY % major; y <= ch; y += major) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(cw, y + 0.5);
  }
  ctx.stroke();

  // Subtle '+' crosshair ticks at major grid intersections
  ctx.strokeStyle = 'rgba(130, 224, 206, 0.16)';
  ctx.beginPath();
  for (let x = offsetX % major; x <= cw; x += major) {
    for (let y = offsetY % major; y <= ch; y += major) {
      ctx.moveTo(x - 3.5 + 0.5, y + 0.5);
      ctx.lineTo(x + 3.5 + 0.5, y + 0.5);
      ctx.moveTo(x + 0.5, y - 3.5 + 0.5);
      ctx.lineTo(x + 0.5, y + 3.5 + 0.5);
    }
  }
  ctx.stroke();

  // Soft warm stage glow behind the puppet horizon line so silhouettes read cleanly
  if (!isGrid2x2) {
    const horizonGlow = ctx.createRadialGradient(
      cw * 0.5,
      floorY - (floorY - crownY) * 0.42,
      20,
      cw * 0.5,
      floorY - (floorY - crownY) * 0.35,
      Math.max(cw * 0.46, 260)
    );
    horizonGlow.addColorStop(0, 'rgba(247, 232, 202, 0.065)');
    horizonGlow.addColorStop(0.55, 'rgba(92, 186, 168, 0.035)');
    horizonGlow.addColorStop(1, 'rgba(10, 19, 19, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Subtle atmospheric darkening below floor plane to ground the stage
  if (!isGrid2x2 && floorY < ch) {
    const floorShade = ctx.createLinearGradient(0, floorY, 0, ch);
    floorShade.addColorStop(0, 'rgba(8, 16, 16, 0.24)');
    floorShade.addColorStop(1, 'rgba(6, 12, 12, 0.48)');
    ctx.fillStyle = floorShade;
    ctx.fillRect(0, floorY, cw, ch - floorY);
  }

  // Outer vignette keeps eye drawn calmly toward the active puppet(s)
  const vig = ctx.createRadialGradient(
    cw * 0.5,
    ch * 0.48,
    Math.min(cw, ch) * 0.28,
    cw * 0.5,
    ch * 0.5,
    Math.max(cw, ch) * 0.72
  );
  vig.addColorStop(0, 'rgba(8, 16, 16, 0)');
  vig.addColorStop(1, 'rgba(5, 11, 11, 0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, cw, ch);

  // Subtle drafting corner framing brackets
  if (cw >= 380 && ch >= 300) {
    const m = 18;
    const arm = 14;
    ctx.strokeStyle = 'rgba(116, 210, 194, 0.22)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(m, m + arm);
    ctx.lineTo(m, m);
    ctx.lineTo(m + arm, m);
    // Top-right
    ctx.moveTo(cw - m - arm, m);
    ctx.lineTo(cw - m, m);
    ctx.lineTo(cw - m, m + arm);
    // Bottom-left
    ctx.moveTo(m, ch - m - arm);
    ctx.lineTo(m, ch - m);
    ctx.lineTo(m + arm, ch - m);
    // Bottom-right
    ctx.moveTo(cw - m - arm, ch - m);
    ctx.lineTo(cw - m, ch - m);
    ctx.lineTo(cw - m, ch - m - arm);
    ctx.stroke();
  }

  // Quiet horizontal datum guides (Floor baseline, Crown height, optional Chair cushion)
  if (!isGrid2x2) {
    ctx.save();
    ctx.lineWidth = 1;

    // Crisp floor baseline with edge fade
    const floorGrad = ctx.createLinearGradient(24, 0, cw - 24, 0);
    floorGrad.addColorStop(0, 'rgba(92, 194, 174, 0)');
    floorGrad.addColorStop(0.12, 'rgba(92, 194, 174, 0.34)');
    floorGrad.addColorStop(0.88, 'rgba(92, 194, 174, 0.34)');
    floorGrad.addColorStop(1, 'rgba(92, 194, 174, 0)');
    ctx.strokeStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(24, floorY + 0.5);
    ctx.lineTo(cw - 24, floorY + 0.5);
    ctx.stroke();

    // Subtle dashed crown datum
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(130, 224, 206, 0.16)';
    ctx.beginPath();
    ctx.moveTo(32, crownY + 0.5);
    ctx.lineTo(cw - 32, crownY + 0.5);
    ctx.stroke();

    if (isSitting) {
      ctx.strokeStyle = 'rgba(227, 178, 97, 0.32)';
      ctx.beginPath();
      ctx.moveTo(32, seatY + 0.5);
      ctx.lineTo(cw - 32, seatY + 0.5);
      ctx.stroke();
    }
    ctx.restore();

    if (isSitting) {
      ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(227, 178, 97, 0.72)';
      ctx.fillText('Seat', cw - 30, seatY - 7);
      ctx.textAlign = 'left';
    }
  }

  // Per-direction studio plinth discs & crisp turnaround captions
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    const meta = DIRECTION_META[v.dir];
    const isFocused = activeView === v.dir;
    const rx = 60 * v.scale;
    const ry = 19.5 * v.scale;

    ctx.save();
    ctx.translate(v.cx, v.floorY);

    // Subtle soft plinth pool beneath feet
    const plinthPool = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * 1.15);
    plinthPool.addColorStop(
      0,
      isFocused ? 'rgba(212, 96, 58, 0.13)' : 'rgba(92, 194, 174, 0.095)'
    );
    plinthPool.addColorStop(0.65, 'rgba(92, 194, 174, 0.025)');
    plinthPool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.scale(1, ry / rx);
    ctx.fillStyle = plinthPool;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle chair stool block behind puppet when in Sit & Sip
    if (isSitting) {
      const sw = 44 * v.scale;
      const sh = 14 * v.scale;
      ctx.fillStyle = 'rgba(182, 131, 86, 0.2)';
      ctx.strokeStyle = 'rgba(227, 178, 97, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-sw * 0.5, -sh - 3 * v.scale, sw, sh, 4 * v.scale);
      ctx.fill();
      ctx.stroke();
    }

    // Outer calibrated isometric plinth ring
    ctx.strokeStyle = isFocused
      ? 'rgba(222, 118, 78, 0.65)'
      : 'rgba(98, 198, 178, 0.26)';
    ctx.lineWidth = isFocused ? 1.5 : 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner subtle dashed compass ring
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(130, 224, 206, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 30-degree isometric axes
    ctx.strokeStyle = 'rgba(104, 202, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.88, -ry * 0.5);
    ctx.lineTo(rx * 0.88, ry * 0.5);
    ctx.moveTo(-rx * 0.88, ry * 0.5);
    ctx.lineTo(rx * 0.88, -ry * 0.5);
    ctx.stroke();

    // Crisp Spec 3 ground facing chevron arrow aligned to 1x1 tile heading
    const hx = meta.headingVec.x * rx * 1.24;
    const hy = meta.headingVec.y * ry * 1.32;
    const bx = meta.headingVec.x * rx * 0.72;
    const by = meta.headingVec.y * ry * 0.76;
    const adx = hx - bx;
    const ady = hy - by;
    const alen = Math.hypot(adx, ady) || 1;
    const aux = adx / alen;
    const auy = ady / alen;
    const apx = -auy;
    const apy = aux;
    const headLen = Math.max(5.5, 6.8 * Math.min(1.2, v.scale));
    const headHalfW = Math.max(3.2, 4.0 * Math.min(1.2, v.scale));
    ctx.strokeStyle = meta.accentHex;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(hx - aux * (headLen * 0.65), hy - auy * (headLen * 0.65));
    ctx.stroke();
    ctx.fillStyle = meta.accentHex;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - aux * headLen + apx * headHalfW, hy - auy * headLen + apy * headHalfW);
    ctx.lineTo(hx - aux * headLen - apx * headHalfW, hy - auy * headLen - apy * headHalfW);
    ctx.closePath();
    ctx.fill();

    // Canonical Spec 3 angle label below plinth
    const codeLabel =
      v.dir === 'NE'
        ? '01 · NE'
        : v.dir === 'NW'
          ? '02 · NW'
          : v.dir === 'SE'
            ? '03 · SE'
            : '04 · SW';
    const friendlyAngle =
      v.dir === 'NE'
        ? 'Rear-Right'
        : v.dir === 'NW'
          ? 'Rear-Left'
          : v.dir === 'SE'
            ? 'Front-Right'
            : 'Front-Left';
    ctx.textAlign = 'center';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = isFocused ? '#F7F1E5' : 'rgba(247, 241, 229, 0.90)';
    ctx.fillText(`${codeLabel} · ${friendlyAngle}`, 0, ry + 22);

    ctx.restore();
  }

  return canvas;
}

/** Traces the single-source-of-truth Style 4 sculpted head-neck-belly silhouette on a 2D context */
function traceCapsulePath(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  spineBend = 0,
  chestPuff = 0
): void {
  const contour = computeCapsuleContour(m, spineBend, chestPuff);
  ctx.beginPath();
  ctx.moveTo(contour.startX, contour.startY);
  for (const seg of contour.segments) {
    ctx.bezierCurveTo(seg.cp1x, seg.cp1y, seg.cp2x, seg.cp2y, seg.x, seg.y);
  }
  ctx.closePath();
}

function drawNubArm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotation: number,
  upperLen: number,
  forearmLen: number,
  fillHex: string,
  patternId: VectorPatternId,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId,
  patterns: PatternBank,
  isFar: boolean,
  woolHandHex?: string,
  bendRad = 0,
  wristwear?: { style: WristwearStyleId; colorHex: string; h: ExtendedPatternHelpers },
  isFront = true,
  suppressStroke = false,
  seamlessShoulder = false
): void {
  const g = computeBentArmGeometry(upperLen, forearmLen, bendRad);
  const { topR, elbowR, tipR } = g;
  const baseFill = isFar ? shadeHex(fillHex, -16) : fillHex;
  // On SE/SW (isFront), near arm is on left (-X) so right (+X) faces torso; on NE/NW, left (-X) faces torso
  const torsoIsRight = isFront;

  const traceArmOutline = (openShoulderCap: boolean) => {
    ctx.beginPath();
    if (openShoulderCap && torsoIsRight) {
      if (seamlessShoulder) {
        // Unclad: begin gently along outer edge leaving full top cap blended into body
        ctx.moveTo(-topR * 0.94, 0.5);
      } else {
        // Clothed: sweep cleanly over outer-top sleeve cap so fabric overlaps aprons cleanly
        ctx.arc(0, 0, topR, -Math.PI * 0.56, Math.PI, true);
      }
    } else if (openShoulderCap && !torsoIsRight) {
      // Inner left (-X) faces torso; start slightly down the inner edge
      ctx.moveTo(-topR * 0.88, seamlessShoulder ? 6.2 : 4.6);
    } else {
      ctx.moveTo(-topR, 0);
    }

    const innerEndY = openShoulderCap && torsoIsRight ? (seamlessShoulder ? 7.8 : 4.6) : 0;
    const innerEndX = topR * (openShoulderCap && torsoIsRight && seamlessShoulder ? 0.86 : 1);
    if (g.bendRad <= -0.005) {
      // Forward flex: soft rounded convex outer arc on left (-X), gentle crook on right (+X)
      ctx.quadraticCurveTo(-elbowR * 1.04, g.elbowY * 0.5, -elbowR, g.elbowY);
      ctx.arc(0, g.elbowY, elbowR, Math.PI, Math.PI + g.bendRad, true);
      ctx.quadraticCurveTo(
        (g.wristLeftX - elbowR) * 0.5,
        (g.wristLeftY + g.elbowY) * 0.5,
        g.wristLeftX,
        g.wristLeftY
      );
      ctx.arc(g.tipCx, g.tipCy, tipR, Math.PI + g.bendRad, g.bendRad, true);
      ctx.quadraticCurveTo(
        (g.innerForearmX + g.wristRightX) * 0.5,
        (g.innerForearmY + g.wristRightY) * 0.5,
        g.innerForearmX,
        g.innerForearmY
      );
      ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerUpperX, g.innerUpperY);
      ctx.quadraticCurveTo(
        (g.innerUpperX + innerEndX) * 0.5,
        (g.innerUpperY + innerEndY) * 0.5,
        innerEndX,
        innerEndY
      );
    } else if (g.bendRad >= 0.005) {
      // Backward flex: gentle crook on left (-X), soft rounded convex outer arc on right (+X)
      ctx.quadraticCurveTo(-topR * 0.96, g.elbowY * 0.45, g.innerUpperX, g.innerUpperY);
      ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerForearmX, g.innerForearmY);
      ctx.quadraticCurveTo(
        (g.innerForearmX + g.wristLeftX) * 0.5,
        (g.innerForearmY + g.wristLeftY) * 0.5,
        g.wristLeftX,
        g.wristLeftY
      );
      ctx.arc(g.tipCx, g.tipCy, tipR, Math.PI + g.bendRad, g.bendRad, true);
      ctx.quadraticCurveTo(
        (g.elbowRightX + g.wristRightX) * 0.5,
        (g.elbowRightY + g.wristRightY) * 0.5,
        g.elbowRightX,
        g.elbowRightY
      );
      ctx.arc(0, g.elbowY, elbowR, g.bendRad, 0, true);
      ctx.quadraticCurveTo(elbowR * 1.04, g.elbowY * 0.5, innerEndX, innerEndY);
    } else {
      ctx.quadraticCurveTo(-elbowR * 1.05, g.elbowY * 0.5, -elbowR, g.elbowY);
      ctx.quadraticCurveTo(
        (-elbowR + g.wristLeftX) * 0.5,
        (g.elbowY + g.wristLeftY) * 0.5,
        g.wristLeftX,
        g.wristLeftY
      );
      ctx.arc(g.tipCx, g.tipCy, tipR, Math.PI + g.bendRad, g.bendRad, true);
      ctx.quadraticCurveTo(
        (elbowR + g.wristRightX) * 0.5,
        (g.elbowY + g.wristRightY) * 0.5,
        elbowR,
        g.elbowY
      );
      ctx.quadraticCurveTo(elbowR * 1.05, g.elbowY * 0.5, innerEndX, innerEndY);
    }

    if (!openShoulderCap) {
      ctx.arc(0, 0, topR, 0, Math.PI, true);
      ctx.closePath();
    } else if (!torsoIsRight) {
      if (seamlessShoulder) {
        ctx.lineTo(topR * 0.94, 0.5);
      } else {
        ctx.arc(0, 0, topR, 0, -Math.PI * 0.44, true);
      }
    }
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  traceArmOutline(false);

  // Soft warm cream Ligne Claire fill (zero harsh seam striping on unclad stubby arms)
  if (seamlessShoulder && activeLightingPass?.flattenMicroNoise) {
    ctx.fillStyle = isFar ? shadeHex(fillHex, -10) : baseFill;
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(
      -topR * 1.05,
      -topR * 0.4,
      Math.max(topR, g.tipCx + tipR),
      Math.max(g.elbowY, g.tipCy + tipR)
    );
    grad.addColorStop(0, shadeHex(baseFill, seamlessShoulder ? 4 : 16));
    grad.addColorStop(0.54, baseFill);
    grad.addColorStop(1, shadeHex(baseFill, seamlessShoulder ? -11 : -22));
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.save();
  ctx.clip();
  // Bare body arms & flat matte sleeves stay completely smooth (zero fiber/grain/line texture)
  if (!seamlessShoulder && patternId !== 'flat_matte' && patternId !== 'felted_wool') {
    applyPatternOverlay(ctx, patternId, finish, patterns);
  }

  // Soft sunlit outer shoulder & forearm highlight rim (clothed sleeves only; unclad stays clean matte)
  if (!seamlessShoulder && patternId !== 'flat_matte') {
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-topR * 0.58, 2);
    ctx.lineTo(-elbowR * 0.58, g.elbowY * 0.92);
    ctx.stroke();
  }

  // Gentle warm shadow tucked strictly inside the armpit crease on near arm
  if (!isFar) {
    const tuckGrad = ctx.createRadialGradient(
      torsoIsRight ? topR * 0.85 : -topR * 0.85,
      8.2,
      1,
      torsoIsRight ? topR * 0.85 : -topR * 0.85,
      8.2,
      topR * 0.92
    );
    tuckGrad.addColorStop(0, seamlessShoulder ? 'rgba(92, 62, 38, 0.10)' : 'rgba(84, 56, 36, 0.15)');
    tuckGrad.addColorStop(1, 'rgba(84, 56, 36, 0)');
    ctx.fillStyle = tuckGrad;
    ctx.beginPath();
    ctx.arc(torsoIsRight ? topR * 0.85 : -topR * 0.85, 8.2, topR * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cozy knitted wrist cuff + peeking plush wool mitten hand when wearing a torso garment
  if (woolHandHex) {
    const handColor = isFar ? shadeHex(woolHandHex, -18) : woolHandHex;
    ctx.save();
    ctx.translate(g.tipCx, g.tipCy);
    ctx.rotate(g.bendRad);
    const cuffY = -tipR * 0.82;
    // Peeking plump felted wool mitten tip with subtle highlight
    const handGrad = ctx.createRadialGradient(-2, cuffY + 4, 1, 0, cuffY + 6, tipR * 1.3);
    handGrad.addColorStop(0, shadeHex(handColor, 14));
    handGrad.addColorStop(1, shadeHex(handColor, -14));
    ctx.fillStyle = handGrad;
    ctx.beginPath();
    ctx.roundRect(-tipR - 2, cuffY + 2, (tipR + 2) * 2, tipR * 2.2, 5);
    ctx.fill();
    // Subtle ribbed cuff band overlapping the hand tip
    ctx.fillStyle = shadeHex(baseFill, -10);
    ctx.beginPath();
    ctx.moveTo(-tipR - 3, cuffY - 3.6);
    ctx.quadraticCurveTo(0, cuffY - 1.0, tipR + 3, cuffY - 3.6);
    ctx.lineTo(tipR + 3, cuffY + 2.4);
    ctx.quadraticCurveTo(0, cuffY + 5.0, -tipR - 3, cuffY + 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.05, inkWidth * 0.58);
    ctx.beginPath();
    ctx.moveTo(-tipR - 2, cuffY - 3.4);
    ctx.quadraticCurveTo(0, cuffY - 0.8, tipR + 2, cuffY - 3.4);
    ctx.moveTo(-tipR - 2, cuffY + 2.4);
    ctx.quadraticCurveTo(0, cuffY + 5.0, tipR + 2, cuffY + 2.4);
    ctx.stroke();
    // Soft rib stitch ticks
    ctx.strokeStyle = 'rgba(68, 46, 32, 0.20)';
    ctx.lineWidth = 0.85;
    for (const rx of [-3.6, 0, 3.6]) {
      ctx.beginPath();
      ctx.moveTo(rx, cuffY - 1.0);
      ctx.lineTo(rx, cuffY + 2.9);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (!suppressStroke) {
    if (seamlessShoulder && !isFar) {
      // Unclad near arm: Pass 0 owns the unbroken outer espresso contour; draw only the delicate
      // rounded tip + gentle torso-side inner crease matching Spec 1 & Spec 3!
      const creaseTopY = Math.min(9.5, Math.max(6.2, g.elbowY * 0.56));
      ctx.beginPath();
      if (torsoIsRight) {
        ctx.arc(g.tipCx, g.tipCy, tipR, Math.PI + g.bendRad, g.bendRad, true);
        if (g.bendRad <= -0.005) {
          ctx.quadraticCurveTo(
            (g.innerForearmX + g.wristRightX) * 0.5,
            (g.innerForearmY + g.wristRightY) * 0.5,
            g.innerForearmX,
            g.innerForearmY
          );
          ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerUpperX, g.innerUpperY);
        } else if (g.bendRad >= 0.005) {
          ctx.quadraticCurveTo(
            (g.elbowRightX + g.wristRightX) * 0.5,
            (g.elbowRightY + g.wristRightY) * 0.5,
            g.elbowRightX,
            g.elbowRightY
          );
          ctx.arc(0, g.elbowY, elbowR, g.bendRad, 0, true);
        } else {
          ctx.quadraticCurveTo(
            (elbowR + g.wristRightX) * 0.5,
            (g.elbowY + g.wristRightY) * 0.5,
            elbowR,
            g.elbowY
          );
        }
        ctx.quadraticCurveTo(topR * 1.02, (g.elbowY + creaseTopY) * 0.5, topR * 0.86, creaseTopY);
      } else {
        ctx.moveTo(-topR * 0.86, creaseTopY);
        if (g.bendRad <= -0.005) {
          ctx.quadraticCurveTo(-topR * 1.02, (g.elbowY + creaseTopY) * 0.5, -elbowR, g.elbowY);
          ctx.arc(0, g.elbowY, elbowR, Math.PI, Math.PI + g.bendRad, true);
        } else if (g.bendRad >= 0.005) {
          ctx.quadraticCurveTo(-topR * 0.96, g.elbowY * 0.5, g.innerUpperX, g.innerUpperY);
          ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerForearmX, g.innerForearmY);
        } else {
          ctx.quadraticCurveTo(-topR * 1.02, (g.elbowY + creaseTopY) * 0.5, -elbowR, g.elbowY);
        }
        ctx.quadraticCurveTo(
          (-elbowR + g.wristLeftX) * 0.5,
          (g.elbowY + g.wristLeftY) * 0.5,
          g.wristLeftX,
          g.wristLeftY
        );
        ctx.arc(g.tipCx, g.tipCy, tipR, Math.PI + g.bendRad, g.bendRad, true);
      }
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = Math.max(1.25, inkWidth * 0.82);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      // Near arm blends smoothly into the felted shoulder cap (matching 1797849251010_01d7a117.jpg)
      const openShoulderCap = !isFar;
      if (
        activeRenderMedium === 'felted_wool' &&
        finish !== 'GREYSCALE_STUDY' &&
        !activeLightingPass?.suppressSpecularAndHalo
      ) {
        traceArmOutline(openShoulderCap);
        ctx.save();
        ctx.globalAlpha *= 0.14;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkWidth + 1.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }
      traceArmOutline(openShoulderCap);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  if (g.showCrease) {
    const creaseAlpha = clamp((Math.abs(g.bendRad) - 0.36) / 0.6, 0, 1) * 0.52;
    ctx.save();
    ctx.globalAlpha *= creaseAlpha;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.0, inkWidth * 0.52);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.creaseStartX, g.creaseStartY);
    ctx.lineTo(g.creaseEndX, g.creaseEndY);
    ctx.stroke();
    ctx.restore();
  }

  if (wristwear && wristwear.style !== 'none') {
    ctx.save();
    ctx.translate(g.tipCx, g.tipCy);
    ctx.rotate(g.bendRad);
    drawWristwear({
      ctx,
      style: wristwear.style,
      colorHex: wristwear.colorHex,
      inkHex,
      inkW: inkWidth,
      armLength: upperLen + forearmLen,
      armCurve: -g.bendRad / 0.45,
      armThickness: tipR * 2,
      isFar,
      finish,
      h: wristwear.h,
    });
    ctx.restore();
  }

  ctx.restore();
}

interface PropSocketProfile {
  /** Outward X offset from hand tip (multiplied by outwardSign) */
  ox: number;
  /** Y offset from hand tip (negative lifts above palm) */
  oy: number;
  /** Calibrated scale relative to ~72px capsule body width */
  scale: number;
  /** How the rounded wool nub hand meets the prop */
  grip: 'tray' | 'cup_wrap' | 'handle' | 'flat_hold' | 'hanging';
  /** Mirror asymmetric +X handles/spouts away from torso */
  mirrorToOutward: boolean;
  /** Relative thumb/clasp nub position inside the hand frame */
  claspX: number;
  claspY: number;
}

const PROP_SOCKET_PROFILES: Record<Exclude<PropStyleId, 'none'>, PropSocketProfile> = {
  // Core 5
  latte_mug: { ox: 5.5, oy: -4.5, scale: 1.08, grip: 'cup_wrap', mirrorToOutward: true, claspX: -1.5, claspY: 1.0 },
  cafe_tray: { ox: 7.5, oy: -8.5, scale: 1.06, grip: 'tray', mirrorToOutward: true, claspX: 0, claspY: -1.5 },
  notebook: { ox: 4.5, oy: -4.0, scale: 1.06, grip: 'flat_hold', mirrorToOutward: true, claspX: -2.0, claspY: 2.5 },
  pastry_bag: { ox: 4.5, oy: -3.5, scale: 1.06, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.5, claspY: 2.0 },
  takeaway_cup: { ox: 4.5, oy: -4.5, scale: 1.08, grip: 'cup_wrap', mirrorToOutward: false, claspX: -1.5, claspY: 1.5 },
  // Extended 11
  espresso_shot: { ox: 5.5, oy: -6.0, scale: 1.12, grip: 'tray', mirrorToOutward: true, claspX: 0, claspY: -1.0 },
  matcha_bowl: { ox: 5.5, oy: -6.5, scale: 1.12, grip: 'tray', mirrorToOutward: false, claspX: 0, claspY: -1.0 },
  teapot_ceramic: { ox: 7.5, oy: -5.0, scale: 1.08, grip: 'handle', mirrorToOutward: true, claspX: -2.0, claspY: 1.0 },
  croissant_plate: { ox: 6.5, oy: -7.5, scale: 1.1, grip: 'tray', mirrorToOutward: false, claspX: 0, claspY: -1.2 },
  french_press: { ox: 6.0, oy: -7.0, scale: 1.08, grip: 'handle', mirrorToOutward: true, claspX: -1.5, claspY: 1.5 },
  milk_pitcher: { ox: 6.5, oy: -5.0, scale: 1.1, grip: 'handle', mirrorToOutward: true, claspX: -1.8, claspY: 0.8 },
  menu_board: { ox: 6.5, oy: -7.0, scale: 1.14, grip: 'flat_hold', mirrorToOutward: false, claspX: -2.0, claspY: 3.5 },
  broom_whisk: { ox: 6.0, oy: -6.5, scale: 1.24, grip: 'handle', mirrorToOutward: true, claspX: 0.5, claspY: 0.5 },
  tote_bouquet: { ox: 6.5, oy: -4.0, scale: 1.14, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.0, claspY: 3.0 },
  open_book: { ox: 7.5, oy: -5.5, scale: 1.16, grip: 'tray', mirrorToOutward: false, claspX: 0, claspY: 0.5 },
  watering_can: { ox: 8.0, oy: -4.0, scale: 1.14, grip: 'handle', mirrorToOutward: true, claspX: -2.0, claspY: 0.5 },
  // Atelier 8
  donut_glazed: { ox: 5.5, oy: -5.5, scale: 1.14, grip: 'cup_wrap', mirrorToOutward: false, claspX: -1.5, claspY: 2.0 },
  iced_latte: { ox: 5.0, oy: -5.5, scale: 1.12, grip: 'cup_wrap', mirrorToOutward: false, claspX: -1.5, claspY: 2.0 },
  cinnamon_roll: { ox: 6.0, oy: -7.0, scale: 1.12, grip: 'tray', mirrorToOutward: false, claspX: 0, claspY: -1.0 },
  cake_slice: { ox: 6.5, oy: -7.5, scale: 1.12, grip: 'tray', mirrorToOutward: false, claspX: 0, claspY: -1.0 },
  coffee_bag: { ox: 5.0, oy: -4.5, scale: 1.1, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.5, claspY: 2.5 },
  espresso_portafilter: { ox: 8.5, oy: -2.0, scale: 1.18, grip: 'handle', mirrorToOutward: true, claspX: 0, claspY: 0.5 },
  lantern_warm: { ox: 4.5, oy: 13.5, scale: 1.16, grip: 'hanging', mirrorToOutward: false, claspX: 0.5, claspY: -0.5 },
  umbrella_folded: { ox: 6.0, oy: -2.0, scale: 1.24, grip: 'handle', mirrorToOutward: true, claspX: 0, claspY: 0.5 },
  // All-Ages 12
  baby_rattle: { ox: 5.5, oy: -4.0, scale: 1.04, grip: 'handle', mirrorToOutward: false, claspX: 0, claspY: 1.5 },
  teddy_plush: { ox: 6.5, oy: -5.5, scale: 1.12, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.5, claspY: 3.0 },
  wooden_spoon: { ox: 5.5, oy: -4.5, scale: 1.06, grip: 'handle', mirrorToOutward: false, claspX: 0, claspY: 2.0 },
  walking_cane: { ox: 6.5, oy: 6.0, scale: 1.16, grip: 'handle', mirrorToOutward: true, claspX: 0, claspY: -1.0 },
  knitting_needles: { ox: 6.0, oy: -4.5, scale: 1.08, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.0, claspY: 2.5 },
  rolled_newspaper: { ox: 6.5, oy: -3.5, scale: 1.06, grip: 'flat_hold', mirrorToOutward: false, claspX: 0, claspY: 1.5 },
  smartphone: { ox: 5.0, oy: -5.5, scale: 1.04, grip: 'cup_wrap', mirrorToOutward: false, claspX: -1.0, claspY: 1.5 },
  vintage_radio: { ox: 6.5, oy: -5.5, scale: 1.08, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.5, claspY: 2.5 },
  bouquet_roses: { ox: 6.5, oy: -5.0, scale: 1.12, grip: 'handle', mirrorToOutward: false, claspX: -1.0, claspY: 2.5 },
  juice_box: { ox: 5.0, oy: -5.0, scale: 1.04, grip: 'cup_wrap', mirrorToOutward: false, claspX: -1.0, claspY: 1.5 },
  clipboard_order: { ox: 6.5, oy: -5.0, scale: 1.08, grip: 'flat_hold', mirrorToOutward: false, claspX: -1.5, claspY: 2.5 },
  balloon_string: { ox: 5.0, oy: -6.0, scale: 1.08, grip: 'handle', mirrorToOutward: false, claspX: 0, claspY: 1.0 },
};

interface HeldPropDrawOptions {
  isOffHand?: boolean;
  isFront?: boolean;
  handColorHex?: string;
  propAutoLevel?: boolean;
}

function drawHeldProp(
  ctx: CanvasRenderingContext2D,
  propStyle: PropStyleId,
  x: number,
  y: number,
  rotation: number,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId,
  opts: HeldPropDrawOptions = {}
): void {
  if (propStyle === 'none') return;
  const isGrey = finish === 'GREYSCALE_STUDY';
  const isFront = opts.isFront ?? true;
  const isOffHand = opts.isOffHand ?? false;
  const outwardSign = isOffHand ? (isFront ? 1 : -1) : isFront ? -1 : 1;
  const handHex = opts.handColorHex ?? (isGrey ? '#CFD5DC' : '#F4ECE0');
  const profile = PROP_SOCKET_PROFILES[propStyle];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.propAutoLevel ? rotation * 0.15 : rotation);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Supporting wool palm pad tucked beneath trays/plates so they sit visibly on the hand
  if (profile.grip === 'tray') {
    ctx.fillStyle = handHex;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.2, inkWidth * 0.85);
    ctx.beginPath();
    ctx.ellipse(profile.claspX + outwardSign * 1.2, profile.claspY + 1.8, 6.2, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Render prop anchored to socket profile with outward X mirroring for asymmetric handles/spouts
  ctx.save();
  ctx.translate(profile.ox * outwardSign, profile.oy);
  ctx.scale(profile.mirrorToOutward ? outwardSign * profile.scale : profile.scale, profile.scale);

  // Soft contact shadow directly underneath tray/plate props
  if (profile.grip === 'tray') {
    ctx.fillStyle = 'rgba(28, 16, 10, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 5.2, propStyle === 'cafe_tray' ? 19 : 11.5, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (propStyle === 'latte_mug') {
    // Saucer base peeking beneath mug
    ctx.fillStyle = isGrey ? '#BEC5CC' : '#E7DEC8';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 9.2, 12.2, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Handle pointing outward (+X) — enforces minimum detail gauge so fill reads cleanly between strokes
    const handleFillW = Math.max(PUPPET_MIN_DETAIL_GAUGE + 0.4, 2.6);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + handleFillW * 0.9;
    ctx.beginPath();
    ctx.arc(9.8, -1, 5.4, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#D8DCE0' : '#F7EFE3';
    ctx.lineWidth = handleFillW;
    ctx.stroke();

    // Ceramic mug body (flat matte vector in Ligne Claire, volumetric gradient otherwise)
    if (activeLightingPass?.flattenMicroNoise) {
      ctx.fillStyle = isGrey ? '#CFD4D9' : '#F2E8D8';
    } else {
      const mugGrad = ctx.createLinearGradient(-10, -11, 10, 9);
      mugGrad.addColorStop(0, isGrey ? '#DEE2E6' : '#FAF3E8');
      mugGrad.addColorStop(0.65, isGrey ? '#CFD4D9' : '#F2E8D8');
      mugGrad.addColorStop(1, isGrey ? '#B2BAC2' : '#D9CCB7');
      ctx.fillStyle = mugGrad;
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-9.5, -11, 19, 20, [3, 3, 6.5, 6.5]);
    ctx.fill();
    ctx.stroke();

    // Café accent band (+ optional specular ceramic glaze arc only outside Ligne Claire)
    ctx.fillStyle = isGrey ? '#8A929A' : '#B86A4B';
    ctx.fillRect(-8.8, 0.5, 17.6, 3.2);
    if (!activeLightingPass?.suppressSpecularAndHalo) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5.8, -6.5);
      ctx.lineTo(-5.8, 5.0);
      ctx.stroke();
    }

    // Coffee crema rim
    ctx.fillStyle = isGrey ? '#7B838B' : '#7A4C31';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -10.5, 8.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny foam heart latte art
    ctx.fillStyle = isGrey ? '#E6E9EC' : '#F9F2E8';
    ctx.beginPath();
    ctx.ellipse(-1.4, -10.6, 1.8, 0.9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(1.4, -10.6, 1.8, 0.9, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Warm steam wisps
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.58)';
    ctx.lineWidth = 1.25;
    for (const sx of [-3.2, 2.2]) {
      ctx.beginPath();
      ctx.moveTo(sx, -14.2);
      ctx.quadraticCurveTo(sx + 1.8, -17.2, sx - 0.6, -20.5);
      ctx.stroke();
    }
  } else if (propStyle === 'cafe_tray') {
    // Raised rim wooden café tray with wood grain
    ctx.fillStyle = isGrey ? '#929AA2' : '#96613D';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-24, -4.5, 48, 9.0, 4.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#ACB4BC' : '#B77F55';
    ctx.beginPath();
    ctx.roundRect(-21, -3.2, 42, 4.2, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-19, -0.5);
    ctx.lineTo(19, -0.5);
    ctx.stroke();

    // Mini cup with handle & steam on tray
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-15.5, -10, 2.8, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#DCE0E4' : '#F7F0E4';
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.roundRect(-15, -16, 12, 12.5, [2, 2, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#7C858D' : '#805032';
    ctx.beginPath();
    ctx.ellipse(-9, -15.5, 5, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.52)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9, -18.5);
    ctx.quadraticCurveTo(-7.2, -21, -9.5, -23.5);
    ctx.stroke();

    // Cozy flaky croissant with laminated ridges
    ctx.fillStyle = isGrey ? '#B9C0C7' : '#D99B48';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.ellipse(9, -8.5, 9.8, 5.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(116, 62, 24, 0.45)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(4.5, -12.2);
    ctx.lineTo(5.8, -4.4);
    ctx.moveTo(9.5, -13.2);
    ctx.lineTo(10.5, -3.8);
    ctx.moveTo(14.0, -11.8);
    ctx.lineTo(14.8, -4.8);
    ctx.stroke();
  } else if (propStyle === 'notebook') {
    const coverGrad = ctx.createLinearGradient(-10, -13, 10, 12);
    coverGrad.addColorStop(0, isGrey ? '#A9B1B9' : '#5D7D92');
    coverGrad.addColorStop(1, isGrey ? '#878F97' : '#3E5768');
    ctx.fillStyle = coverGrad;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-10, -13, 20, 25, 3.5);
    ctx.fill();
    ctx.stroke();

    // Cream page edge with subtle ruling ticks
    ctx.fillStyle = isGrey ? '#E1E5E9' : '#F5ECE0';
    ctx.fillRect(6, -11, 2.8, 21);
    ctx.strokeStyle = 'rgba(92, 68, 52, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(6.3, -6);
    ctx.lineTo(8.5, -6);
    ctx.moveTo(6.3, 0);
    ctx.lineTo(8.5, 0);
    ctx.moveTo(6.3, 6);
    ctx.lineTo(8.5, 6);
    ctx.stroke();

    // Stitched spine & elastic strap
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-6.5, -12);
    ctx.lineTo(-6.5, 11);
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#606870' : '#3A4A54';
    ctx.fillRect(2.5, -12.5, 2.2, 24);
    // Embossed gold emblem dot on front cover
    ctx.fillStyle = isGrey ? '#DCE2E8' : '#E5BA64';
    ctx.beginPath();
    ctx.roundRect(-3.8, -6.5, 5.2, 5.2, 1.2);
    ctx.fill();

    // Ribbon bookmark tail
    ctx.fillStyle = isGrey ? '#687179' : '#D4603A';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.78;
    ctx.beginPath();
    ctx.moveTo(-2, 11);
    ctx.lineTo(3, 11);
    ctx.lineTo(3, 18);
    ctx.lineTo(0.5, 15.5);
    ctx.lineTo(-2, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'pastry_bag') {
    // Kraft bakery paper bag with volume fold
    const bagGrad = ctx.createLinearGradient(-11, -12, 11, 14);
    bagGrad.addColorStop(0, isGrey ? '#CCD2D8' : '#DEB483');
    bagGrad.addColorStop(1, isGrey ? '#A9B0B7' : '#BD8D5D');
    ctx.fillStyle = bagGrad;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.moveTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(11, 13);
    ctx.quadraticCurveTo(0, 15.5, -11, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kraft crinkle fold lines + twine bow accent
    ctx.strokeStyle = 'rgba(116, 76, 40, 0.3)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-5.5, -7);
    ctx.lineTo(-7.2, 11);
    ctx.moveTo(4.2, -5);
    ctx.lineTo(6.0, 9);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#E6EAEE' : '#F4ECE0';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9.4, -8.5);
    ctx.lineTo(9.4, -8.5);
    ctx.stroke();

    // Scalloped folded top cuff
    ctx.fillStyle = isGrey ? '#AFB6BD' : '#C39463';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.9;
    ctx.beginPath();
    ctx.roundRect(-9.5, -15, 19, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Bakery seal sticker with cream highlight ring
    ctx.fillStyle = isGrey ? '#7B838B' : '#C85A38';
    ctx.beginPath();
    ctx.arc(0, -10, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGrey ? '#E2E6EA' : '#FAF0E2';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, -10, 2.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (propStyle === 'takeaway_cup') {
    // Tapered paper cup with subtle shadow gradient
    const cupGrad = ctx.createLinearGradient(-8.5, -10, 8.5, 12);
    cupGrad.addColorStop(0, isGrey ? '#E4E8EC' : '#FBF5EA');
    cupGrad.addColorStop(1, isGrey ? '#C2C8CE' : '#E3D5BE');
    ctx.fillStyle = cupGrad;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.moveTo(-8.5, -10);
    ctx.lineTo(8.5, -10);
    ctx.lineTo(6.2, 12);
    ctx.lineTo(-6.2, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Corrugated kraft heat sleeve + tiny café bean stamp
    ctx.fillStyle = isGrey ? '#A5ADB5' : '#C38D5C';
    ctx.beginPath();
    ctx.moveTo(-7.8, -3);
    ctx.lineTo(7.8, -3);
    ctx.lineTo(6.9, 6);
    ctx.lineTo(-6.9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(84, 52, 26, 0.25)';
    ctx.lineWidth = 0.85;
    for (const rx of [-5, -2.5, 2.5, 5]) {
      ctx.beginPath();
      ctx.moveTo(rx, -2.2);
      ctx.lineTo(rx * 0.88, 5.2);
      ctx.stroke();
    }
    ctx.fillStyle = isGrey ? '#687078' : '#5E3824';
    ctx.beginPath();
    ctx.ellipse(0, 1.6, 2.2, 1.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Dome lid + drink slot + steam
    ctx.fillStyle = isGrey ? '#EAEEF1' : '#FAF4EA';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.9;
    ctx.beginPath();
    ctx.roundRect(-10, -14.5, 20, 5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = inkHex;
    ctx.fillRect(-2.5, -13.5, 5, 1.6);
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.52)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -16.5);
    ctx.quadraticCurveTo(1.8, -19.2, -0.5, -22.2);
    ctx.stroke();
  } else {
    if (!drawExtendedProp(ctx, propStyle, inkHex, inkWidth, finish)) {
      if (!drawAtelierProp(ctx, propStyle, inkHex, inkWidth, finish)) {
        drawAllAgesProp(ctx, propStyle, inkHex, inkWidth, finish);
      }
    }
  }
  ctx.restore();

  // Tactile rounded wool hand-wrap clasp nub seated ON TOP of held items so they feel genuinely gripped!
  if (profile.grip === 'cup_wrap' || profile.grip === 'handle' || profile.grip === 'flat_hold' || profile.grip === 'hanging') {
    ctx.fillStyle = handHex;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.2, inkWidth * 0.82);
    const rx = profile.grip === 'hanging' ? 4.4 : 4.8;
    const ry = profile.grip === 'flat_hold' ? 3.8 : 4.2;
    ctx.beginPath();
    ctx.ellipse(profile.claspX, profile.claspY, rx, ry, outwardSign * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle sunlit knuckle highlight
    ctx.fillStyle = 'rgba(255, 250, 242, 0.35)';
    ctx.beginPath();
    ctx.arc(profile.claspX - outwardSign * 1.1, profile.claspY - 1.1, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCapsulePuppetCore(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  patterns: PatternBank,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>,
  lightingConfig?: PuppetStudioLightingConfig | null
): void {
  const { wardrobe, proportions, finish, physics } = preset;
  const medium: ColorMediumId = wardrobe.colorMedium ?? 'felted_wool';
  const prevMedium = activeRenderMedium;
  const prevLighting = activeLightingPass;
  const lightingPass = lightingConfig ? evaluatePuppetLightingPass(lightingConfig) : null;
  activeRenderMedium = medium;
  activeLightingPass = lightingPass;
  try {
  const m = computeCapsuleMetrics(proportions);
  const bodyAdapt = computeBodyAdaptationFrame(
    m,
    proportions,
    frame.spineBend,
    frame.chestPuff,
    frame.expression.headBob
  );
  const isFront = frame.orientation === 'FRONT_34';
  const hairRig = solveHairRig({
    m,
    wardrobe,
    physics,
    bodyCom: frame.nodes.bodyCom,
    headFollowX: bodyAdapt.headFollowX,
    headFollowY: bodyAdapt.headFollowY,
    faceParallaxX: frame.faceParallaxX,
    faceParallaxY: frame.faceParallaxY,
    waddleRollRad: frame.waddleRollRad,
    hairLagRad: frame.hairLagRad,
    hairTipLagRad: frame.hairTipLagRad,
    crownLagRad: frame.crownLagRad,
    crownLagY: frame.crownLagY,
    phase: frame.phase,
    isFront,
  });
  const inkHex = resolveColor(wardrobe.inkHex, finish, '#2A3136', 'felted_wool', true);
  const rawInkW = bodyAdapt.outlineWidth(wardrobe.inkWidth, 'outer');
  const inkW = lightingPass && !lightingPass.showInkLines ? 0.01 : rawInkW;

  const woolHex = resolveColor(wardrobe.woolBaseHex, finish, '#D6DADE', medium);
  const feetHex = resolveColor(wardrobe.feetTintHex, finish, '#BFC5CB', medium);
  const footwearHex = resolveColor(wardrobe.footwearHex ?? '#5C4334', finish, '#7A838C', medium);
  const garmentHex = resolveColor(wardrobe.garmentHex, finish, '#B3BAC1', medium);
  const apronHex = resolveColor(wardrobe.apronHex, finish, '#89929B', medium);
  const scarfHex = resolveColor(wardrobe.scarfOrBagHex, finish, '#7A838C', medium);
  const hairHex = resolveColor(wardrobe.hairHex, finish, '#69727B', medium);
  const hairAccessoryHex = resolveColor(
    wardrobe.hairAccessoryHex ?? '#E6B86A',
    finish,
    '#C4CAD0',
    medium
  );
  const hatHex = resolveColor(wardrobe.hatHex, finish, '#9DA6AF', medium);
  const eyeHex = resolveColor(wardrobe.eyewearHex, finish, '#2A3136', 'felted_wool');
  const outerwearHex = resolveColor(wardrobe.outerwearHex ?? '#7D5B47', finish, '#8E949C', medium);
  const neckwearHex = resolveColor(wardrobe.neckwearHex ?? '#C85A38', finish, '#9EA4AC', medium);
  const waistBeltHex = resolveColor(wardrobe.waistBeltHex ?? '#6A4730', finish, '#787E86', medium);
  const facialHairHex = resolveColor(wardrobe.facialHairHex ?? '#5A3B2A', finish, '#70767D', medium);
  const faceDetailHex = resolveColor(wardrobe.faceDetailHex ?? '#B67A5A', finish, '#8B9096', 'felted_wool');
  const legwearHex = resolveColor(wardrobe.legwearHex ?? '#EAE0D0', finish, '#C4C9CE', medium);
  const wristwearHex = resolveColor(wardrobe.wristwearHex ?? '#6A4730', finish, '#7E848C', medium);
  const wristwearCfg =
    wardrobe.wristwearStyle && wardrobe.wristwearStyle !== 'none'
      ? { style: wardrobe.wristwearStyle, colorHex: wristwearHex }
      : undefined;

  const isLayerVisible = (id: CapsuleLayerId): boolean => {
    if (soloLayers.size > 0) return soloLayers.has(id);
    return !hiddenLayers.has(id);
  };

  const withLayerOpacity = (id: CapsuleLayerId, fn: () => void) => {
    if (!isLayerVisible(id)) return;
    const op = layerOpacity[id] ?? 1;
    if (op <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= op;
    fn();
    ctx.restore();
  };

  const sleevedOuterwear =
    wardrobe.outerwearStyle === 'open_cardigan' ||
    wardrobe.outerwearStyle === 'haori_open' ||
    wardrobe.outerwearStyle === 'trench_lapel' ||
    wardrobe.outerwearStyle === 'varsity_shrug';
  const armBaseFill = sleevedOuterwear
    ? outerwearHex
    : wardrobe.garmentStyle !== 'none'
      ? garmentHex
      : woolHex;
  const armPattern = sleevedOuterwear
    ? (wardrobe.outerwearPattern ?? 'flat_matte')
    : wardrobe.garmentStyle !== 'none'
      ? wardrobe.garmentPattern
      : 'flat_matte';

  const traceCurvedCapsule = (
    targetCtx: CanvasRenderingContext2D,
    gm: CapsuleGeometryMetrics
  ) => traceCapsulePath(targetCtx, gm, frame.spineBend, frame.chestPuff);

  const extHelpers: ExtendedPatternHelpers = {
    shadeHex,
    applyPattern: (targetCtx, pat, targetFinish) =>
      applyPatternOverlay(targetCtx, pat, targetFinish, patterns),
    traceCapsule: traceCurvedCapsule,
    halfWidthAtY: getCapsuleHalfWidthAtY,
    adapt: bodyAdapt,
  };

  // Unclad / beanie-only bodies fuse torso, far arm, and stub legs into one unbroken outer contour
  const isSeamlessUnclad =
    wardrobe.garmentStyle === 'none' &&
    (wardrobe.outerwearStyle ?? 'none') === 'none' &&
    wardrobe.apronStyle === 'none' &&
    (!wardrobe.footwearStyle || wardrobe.footwearStyle === 'none') &&
    (!wardrobe.legwearStyle || wardrobe.legwearStyle === 'none');

  const traceBareStubLegPath = (
    targetCtx: CanvasRenderingContext2D,
    hipWorld?: { x: number; y: number },
    footNode?: { x: number; y: number; rotation: number; scaleX: number; scaleY: number }
  ) => {
    const g = computeStubFootLocalGeometry(hipWorld, footNode, isFront);
    const { toeX, heelX, soleY, legTopY, topLeftX, topRightX, hipLX, hipLY, toeTipY, heelCornerY } = g;

    targetCtx.beginPath();
    targetCtx.moveTo(topLeftX, legTopY + 3.0);
    targetCtx.bezierCurveTo(
      topLeftX + 1.4,
      legTopY - 2.0,
      topRightX - 1.4,
      legTopY - 2.0,
      topRightX,
      legTopY + 3.0
    );
    // Soft pear-tapered curve flowing from pelvic root into cute rounded toe bump
    targetCtx.bezierCurveTo(
      topRightX - 0.6,
      hipLY + 4.0,
      toeX + 1.8,
      -2.6,
      toeX - 0.2,
      toeTipY
    );
    targetCtx.quadraticCurveTo(toeX - 1.2, soleY, toeX - 3.4, soleY);
    // Flat ground-contact pad (Spec 1 #05) sitting cleanly on floor datum
    targetCtx.lineTo(heelX + 3.0, soleY);
    targetCtx.quadraticCurveTo(heelX + 1.0, soleY, heelX + 0.3, heelCornerY);
    targetCtx.bezierCurveTo(
      heelX - 1.0,
      -2.4,
      topLeftX + 0.4,
      hipLY + 3.8,
      topLeftX,
      legTopY + 3.0
    );
    targetCtx.closePath();
    return { toePull: toeX, heelPull: heelX, legTopY, hipLX, hipLY, soleY };
  };

  const strokeUnifiedUncladSilhouette = () => {
    const drawFootInk = (
      node: { x: number; y: number; rotation: number; scaleX: number; scaleY: number },
      hip: { x: number; y: number }
    ) => {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(node.rotation);
      ctx.scale(node.scaleX, node.scaleY);
      traceBareStubLegPath(ctx, hip, node);
      ctx.stroke();
      ctx.restore();
    };
    const drawArmInk = (
      node: { x: number; y: number; rotation: number },
      bendRad: number
    ) => {
      const g = computeBentArmGeometry(m.upperArmLength, m.forearmLength, bendRad);
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(node.rotation);
      ctx.beginPath();
      ctx.moveTo(-g.topR, 0);
      if (g.bendRad <= -0.005) {
        ctx.quadraticCurveTo(-g.elbowR * 1.04, g.elbowY * 0.5, -g.elbowR, g.elbowY);
        ctx.arc(0, g.elbowY, g.elbowR, Math.PI, Math.PI + g.bendRad, true);
        ctx.quadraticCurveTo(
          (g.wristLeftX - g.elbowR) * 0.5,
          (g.wristLeftY + g.elbowY) * 0.5,
          g.wristLeftX,
          g.wristLeftY
        );
        ctx.arc(g.tipCx, g.tipCy, g.tipR, Math.PI + g.bendRad, g.bendRad, true);
        ctx.quadraticCurveTo(
          (g.innerForearmX + g.wristRightX) * 0.5,
          (g.innerForearmY + g.wristRightY) * 0.5,
          g.innerForearmX,
          g.innerForearmY
        );
        ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerUpperX, g.innerUpperY);
        ctx.quadraticCurveTo(
          (g.innerUpperX + g.topR) * 0.5,
          g.innerUpperY * 0.5,
          g.topR,
          0
        );
      } else if (g.bendRad >= 0.005) {
        ctx.quadraticCurveTo(-g.topR * 0.96, g.elbowY * 0.45, g.innerUpperX, g.innerUpperY);
        ctx.quadraticCurveTo(g.innerCornerX, g.innerCornerY, g.innerForearmX, g.innerForearmY);
        ctx.quadraticCurveTo(
          (g.innerForearmX + g.wristLeftX) * 0.5,
          (g.innerForearmY + g.wristLeftY) * 0.5,
          g.wristLeftX,
          g.wristLeftY
        );
        ctx.arc(g.tipCx, g.tipCy, g.tipR, Math.PI + g.bendRad, g.bendRad, true);
        ctx.quadraticCurveTo(
          (g.elbowRightX + g.wristRightX) * 0.5,
          (g.elbowRightY + g.wristRightY) * 0.5,
          g.elbowRightX,
          g.elbowRightY
        );
        ctx.arc(0, g.elbowY, g.elbowR, g.bendRad, 0, true);
        ctx.quadraticCurveTo(g.elbowR * 1.04, g.elbowY * 0.5, g.topR, 0);
      } else {
        ctx.quadraticCurveTo(-g.elbowR * 1.05, g.elbowY * 0.5, -g.elbowR, g.elbowY);
        ctx.quadraticCurveTo(
          (-g.elbowR + g.wristLeftX) * 0.5,
          (g.elbowY + g.wristLeftY) * 0.5,
          g.wristLeftX,
          g.wristLeftY
        );
        ctx.arc(g.tipCx, g.tipCy, g.tipR, Math.PI + g.bendRad, g.bendRad, true);
        ctx.quadraticCurveTo(
          (g.elbowR + g.wristRightX) * 0.5,
          (g.elbowY + g.wristRightY) * 0.5,
          g.elbowR,
          g.elbowY
        );
        ctx.quadraticCurveTo(g.elbowR * 1.05, g.elbowY * 0.5, g.topR, 0);
      }
      ctx.arc(0, 0, g.topR, 0, Math.PI, true);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    ctx.save();
    ctx.strokeStyle = inkHex;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = inkW * 2;
    if (isLayerVisible('L02')) {
      drawFootInk(frame.nodes.farFoot, frame.nodes.farHip);
      drawFootInk(frame.nodes.nearFoot, frame.nodes.nearHip);
    }
    if (isLayerVisible('L04')) drawArmInk(frame.layers.L04, frame.farElbowBendRad);
    if (isLayerVisible('L11')) drawArmInk(frame.layers.L11, frame.nearElbowBendRad);
    ctx.save();
    ctx.translate(frame.nodes.bodyCom.x, frame.nodes.bodyCom.y);
    ctx.rotate(frame.nodes.bodyCom.rotation);
    ctx.scale(frame.nodes.bodyCom.scaleX, frame.nodes.bodyCom.scaleY);
    traceCurvedCapsule(ctx, m);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  };

  const drawBareLegFill = (
    node: { x: number; y: number; rotation: number; scaleX: number; scaleY: number },
    hip: { x: number; y: number },
    isFar: boolean,
    softTopBlend: boolean
  ) => {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(node.rotation);
    ctx.scale(node.scaleX, node.scaleY);
    const fill = isFar ? shadeHex(feetHex, -10) : woolHex;
    const { toePull, heelPull, legTopY, hipLX, hipLY, soleY } = traceBareStubLegPath(ctx, hip, node);
    if (!softTopBlend) {
      const grad = ctx.createLinearGradient(0, legTopY, 0, soleY);
      grad.addColorStop(0, shadeHex(fill, 6));
      grad.addColorStop(0.65, fill);
      grad.addColorStop(1, shadeHex(fill, -14));
      ctx.fillStyle = grad;
      ctx.fill();
    } else {
      // Seamless lower-pelvis blend: clip cleanly below hip socket & feather narrowly with exact wool tone
      // so the legs never cast ghosted rectangular columns up onto the stomach!
      const [fr, fg, fb] = parseRgbHex(fill);
      const blendTopY = hipLY - 1.5;
      const blendBotY = hipLY + 6.5;
      const hipFill = ctx.createLinearGradient(0, blendTopY, 0, soleY);
      hipFill.addColorStop(0, `rgba(${fr}, ${fg}, ${fb}, 0)`);
      const midStop = clamp((blendBotY - blendTopY) / Math.max(1, soleY - blendTopY), 0.12, 0.45);
      hipFill.addColorStop(midStop, fill);
      hipFill.addColorStop(0.84, isFar ? shadeHex(fill, -4) : fill);
      hipFill.addColorStop(1, shadeHex(fill, isFar ? -18 : -12));
      ctx.fillStyle = hipFill;
      ctx.fill();
    }
    ctx.save();
    ctx.clip();
    // Subtle warm ground-contact pad shading right along the flat sole
    const soleGrad = ctx.createLinearGradient(0, soleY - 3.6, 0, soleY + 0.4);
    soleGrad.addColorStop(0, 'rgba(62, 38, 24, 0)');
    soleGrad.addColorStop(1, isFar ? 'rgba(62, 38, 24, 0.18)' : 'rgba(62, 38, 24, 0.12)');
    ctx.fillStyle = soleGrad;
    ctx.fillRect(heelPull - 4, soleY - 3.6, toePull - heelPull + 9, 4.4);
    ctx.restore();

    // Spec 1 delicate fixed-joint hip fold seam on near unclad leg (zero detached peg cutoff!)
    if (softTopBlend && !isFar) {
      ctx.strokeStyle = hexToRgba(inkHex, 0.46);
      ctx.lineWidth = Math.max(1.2, inkW * 0.54);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hipLX + (isFront ? 7.2 : -7.2), hipLY + 1.6);
      ctx.quadraticCurveTo(
        hipLX + (isFront ? 1.0 : -1.0),
        hipLY + 4.8,
        hipLX + (isFront ? -6.0 : 6.0),
        hipLY + 2.6
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawSingleLayer = (layerId: CapsuleLayerId) => {
    switch (layerId) {
      case 'L01': {
        withLayerOpacity('L01', () => {
          const s = frame.shadowScale;
          const rx = 38 * proportions.capsuleWidth * s;
          const ry = 11.2 * s;
          // Mirror-compensated sun shadow offset so SW/SE cast shadows stay aligned to world sun angle
          const castDx = lightingPass ? lightingPass.shadowOffsetX * frame.mirrorX : 0;
          const castDy = lightingPass ? lightingPass.shadowOffsetY : 0;
          const stretchX = lightingPass ? lightingPass.shadowStretchX : 1;
          const shAlpha = lightingPass ? lightingPass.shadowAlpha : 0.4;
          if (shAlpha <= 0.005) return;

          // 1. Directional sun-cast drop shadow aligned to Studio key sun azimuth & elevation
          if (lightingPass && (Math.abs(castDx) > 0.4 || Math.abs(castDy) > 0.2)) {
            ctx.save();
            ctx.translate(castDx, 2.8 + castDy);
            ctx.scale(stretchX, (ry * 0.92) / Math.max(1, rx));
            const castGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
            castGrad.addColorStop(0, `rgba(20, 18, 22, ${(shAlpha * 0.62).toFixed(3)})`);
            castGrad.addColorStop(0.72, `rgba(20, 18, 22, ${(shAlpha * 0.3).toFixed(3)})`);
            castGrad.addColorStop(1, 'rgba(20, 18, 22, 0)');
            ctx.fillStyle = castGrad;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 2. Grounded contact shadow locked directly at foot plinth (0, 2.5) on 1x1 navigation tile
          ctx.save();
          ctx.translate(0, 2.5);
          ctx.scale(1, ry / Math.max(1, rx));
          const shGrad = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
          shGrad.addColorStop(0, `rgba(14, 18, 20, ${shAlpha.toFixed(3)})`);
          shGrad.addColorStop(0.68, `rgba(14, 18, 20, ${(shAlpha * 0.6).toFixed(3)})`);
          shGrad.addColorStop(1, 'rgba(14, 18, 20, 0)');
          ctx.fillStyle = shGrad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        break;
      }

      case 'L02': {
        withLayerOpacity('L02', () => {
          const drawFoot = (
            node: { x: number; y: number; rotation: number; scaleX: number; scaleY: number },
            hip: { x: number; y: number },
            bobY: number,
            isFar: boolean
          ) => {
            // Subtle floor-plane shadow directly under a lifted foot during waddle swing
            if (bobY > 0.6) {
              const liftNorm = clamp(bobY / 12, 0, 1);
              ctx.save();
              ctx.translate(node.x, (isFar ? -3.2 : 0.0) + 3.2);
              ctx.fillStyle = `rgba(12, 18, 20, ${(0.22 * (1 - liftNorm * 0.45)).toFixed(3)})`;
              ctx.beginPath();
              ctx.ellipse(
                1.5,
                0,
                (10.2 * (1 - liftNorm * 0.25)) * node.scaleX,
                (3.2 * (1 - liftNorm * 0.25)) * node.scaleY,
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
              ctx.restore();
            }

            ctx.save();
            ctx.translate(node.x, node.y);
            ctx.rotate(node.rotation);
            ctx.scale(node.scaleX, node.scaleY);

            const legwearStyle = wardrobe.legwearStyle ?? 'none';
            const renderLegwearFn =
              legwearStyle !== 'none'
                ? () => {
                    drawLegwearOverlay({
                      ctx,
                      style: legwearStyle,
                      colorHex: legwearHex,
                      inkHex,
                      inkW,
                      isFront,
                      isFar,
                      finish,
                      h: extHelpers,
                    });
                  }
                : undefined;
            if (wardrobe.footwearStyle && wardrobe.footwearStyle !== 'none') {
              const shoeArgs = {
                ctx,
                style: wardrobe.footwearStyle,
                colorHex: footwearHex,
                pattern: wardrobe.footwearPattern ?? 'flat_matte',
                feetHex,
                inkHex,
                inkW,
                isFront,
                isFar,
                finish,
                h: extHelpers,
                renderLegwear: renderLegwearFn,
              };
              const drewShoe = drawFootwearOverlay(shoeArgs) || drawAllAgesFootwear(shoeArgs);
              if (drewShoe) {
                ctx.restore();
                return;
              }
            }

            const { toePull, heelPull, legTopY, soleY } = traceBareStubLegPath(ctx, hip, node);
            const fill = isSeamlessUnclad
              ? isFar
                ? shadeHex(feetHex, -10)
                : woolHex
              : isFar
                ? shadeHex(feetHex, -16)
                : feetHex;
            if (isSeamlessUnclad && lightingPass?.flattenMicroNoise) {
              ctx.fillStyle = fill;
            } else {
              const grad = ctx.createLinearGradient(0, legTopY, 0, soleY);
              grad.addColorStop(0, shadeHex(fill, 6));
              grad.addColorStop(0.65, fill);
              grad.addColorStop(1, shadeHex(fill, -16));
              ctx.fillStyle = grad;
            }
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.fill();
            ctx.save();
            ctx.clip();
            if (!isSeamlessUnclad) {
              const legAoGrad = ctx.createLinearGradient(0, legTopY + 3, 0, -3.0);
              legAoGrad.addColorStop(0, 'rgba(62, 38, 24, 0.20)');
              legAoGrad.addColorStop(0.62, 'rgba(62, 38, 24, 0.04)');
              legAoGrad.addColorStop(1, 'rgba(62, 38, 24, 0)');
              ctx.fillStyle = legAoGrad;
              ctx.fillRect(heelPull - 4, legTopY, toePull - heelPull + 9, 19);
            }
            const soleGrad = ctx.createLinearGradient(0, soleY - 3.6, 0, soleY + 0.4);
            soleGrad.addColorStop(0, 'rgba(62, 38, 24, 0)');
            soleGrad.addColorStop(1, isFar ? 'rgba(62, 38, 24, 0.18)' : 'rgba(62, 38, 24, 0.12)');
            ctx.fillStyle = soleGrad;
            ctx.fillRect(heelPull - 4, soleY - 3.6, toePull - heelPull + 9, 4.4);
            ctx.restore();
            if (legwearStyle !== 'none') {
              drawLegwearOverlay({
                ctx,
                style: legwearStyle,
                colorHex: legwearHex,
                inkHex,
                inkW,
                isFront,
                isFar,
                finish,
                h: extHelpers,
              });
            }
            if (!isSeamlessUnclad) {
              traceBareStubLegPath(ctx, hip, node);
              ctx.stroke();
            }
            ctx.restore();
          };
          drawFoot(frame.nodes.farFoot, frame.nodes.farHip, frame.farFootBobY, true);
          drawFoot(frame.nodes.nearFoot, frame.nodes.nearHip, frame.nearFootBobY, false);
        });
        break;
      }

      case 'L03': {
        const hairSideStyle = wardrobe.hairSideStyle ?? 'none';
        if (wardrobe.hairBackStyle === 'none' && (isFront || hairSideStyle === 'none')) break;
        withLayerOpacity('L03', () => {
          const l = frame.layers.L03;
          const isFlowingLong = wardrobe.hairBackStyle === 'long_curtain';
          const hairShearX = hairRig.motion.backTipShear;
          const hairBounceY = hairRig.motion.backBounceY;
          ctx.save();
          // Unified skull frame shared identically across L03, L09, and L10
          applyHairSkullFrame(ctx, hairRig);

          const hasHat = hairRig.hasHat;
          // In NE/NW rear views, subtle foreshortened side-lock wisps peek out behind cheeks with gentle shear
          if (!isFront && hairSideStyle !== 'none') {
            ctx.save();
            applyCrownAnchoredHairShear(
              ctx,
              hairRig.anchors.templeY + 2,
              hairRig.motion.sideShear * 0.85,
              hairRig.motion.sideBounceY * 0.8
            );
            drawHairSideLocks({
              ctx,
              style: hairSideStyle,
              m,
              hairHex,
              accentHex: hairAccessoryHex,
              inkHex,
              inkW,
              isFront: false,
              hasHat,
              parallaxX: 0,
              parallaxY: 0,
              finish,
              h: extHelpers,
              hairRig,
            });
            ctx.restore();
          }
          if (wardrobe.hairBackStyle === 'none') {
            ctx.restore();
            return;
          }
          // Non-long_curtain styles get crown-anchored progressive shear (no rigid brick pivoting!)
          if (!isFlowingLong) {
            applyCrownAnchoredHairShear(ctx, hairRig.anchors.scalpTopY + 12, hairShearX, hairBounceY);
          }
          const backHairArgs = {
            ctx,
            style: wardrobe.hairBackStyle,
            m,
            hairHex,
            accentHex: hatHex,
            inkHex,
            inkW,
            isFront,
            hasHat,
            finish,
            h: extHelpers,
          };
          if (
            drawExtendedHairBack(backHairArgs) ||
            drawAtelierHairBack(backHairArgs) ||
            drawAllAgesHairBack(backHairArgs)
          ) {
            ctx.restore();
            return;
          }
          if (wardrobe.hairBackStyle === 'long_curtain') {
            drawLayeredLongCurtainHair(ctx, {
              m,
              hairHex,
              inkHex,
              inkW,
              isFront,
              hasHat,
              hairLagRad: frame.hairLagRad,
              hairTipLagRad: frame.hairTipLagRad,
              waddleRollRad: frame.waddleRollRad,
              phase: frame.phase,
              finish,
              shadeHex,
              hairRig,
            });
            void l;
            ctx.restore();
            return;
          }
          const grad = ctx.createRadialGradient(
            isFront ? 8 : -12,
            hairRig.anchors.scalpTopY + 26,
            6,
            isFront ? 0 : -4,
            m.crownLocalY + m.bodyHeight * 0.45,
            m.baseHalfW * 1.48
          );
          grad.addColorStop(0, shadeHex(hairHex, 22));
          grad.addColorStop(0.56, hairHex);
          grad.addColorStop(1, shadeHex(hairHex, -26));
          ctx.fillStyle = grad;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';

          const style = wardrobe.hairBackStyle;
          const topY = hairRig.anchors.scalpTopY;
          const cheekW = hairRig.anchors.cheekHW + (hasHat ? 0.6 : 1.0);
          const neckW = hairRig.anchors.neckHW + 0.4;
          const rearCx = -11.0;
          const lScale = isFront ? 1.0 : 1.07;
          const rScale = isFront ? 1.0 : 0.88;
          const domePeakX = isFront ? 0 : -4.8;
          const hemCx = isFront ? 0 : rearCx;

          const traceBackHair = () => {
            ctx.beginPath();
            if (style === 'soft_bob') {
              // Sculpted inward-curling rounded bob with 3/4 depth bias (-X full rear curve, +X tucked side)
              const hemY = m.neckLocalY + 13;
              ctx.moveTo(domePeakX, topY);
              ctx.bezierCurveTo(
                domePeakX + cheekW * 0.68 * rScale,
                topY - 1.2,
                cheekW * 1.07 * rScale,
                topY + 18,
                cheekW * 1.04 * rScale,
                m.faceLocalY + 11
              );
              ctx.bezierCurveTo(
                cheekW * 1.03 * rScale,
                hemY - 2,
                neckW * 1.12 * rScale,
                hemY + 6,
                hemCx + neckW * 0.72 * rScale,
                hemY + 9
              );
              ctx.quadraticCurveTo(hemCx + neckW * 0.34 * rScale, hemY + 13, hemCx, hemY + 11);
              ctx.quadraticCurveTo(
                hemCx - neckW * 0.34 * lScale,
                hemY + 13,
                -neckW * 0.72 * lScale,
                hemY + 9
              );
              ctx.bezierCurveTo(
                -neckW * 1.12 * lScale,
                hemY + 6,
                -cheekW * 1.03 * lScale,
                hemY - 2,
                -cheekW * 1.04 * lScale,
                m.faceLocalY + 11
              );
              ctx.bezierCurveTo(
                -cheekW * 1.07 * lScale,
                topY + 18,
                domePeakX - cheekW * 0.68 * lScale,
                topY - 1.2,
                domePeakX,
                topY
              );
            } else if (style === 'low_buns') {
              const hemY = m.neckLocalY + 5;
              ctx.moveTo(domePeakX, topY);
              ctx.bezierCurveTo(
                domePeakX + cheekW * 0.7 * rScale,
                topY - 1,
                cheekW * 1.02 * rScale,
                topY + 18,
                cheekW * 0.96 * rScale,
                m.faceLocalY + 9
              );
              ctx.quadraticCurveTo(
                neckW * 1.02 * rScale,
                hemY + 6,
                hemCx + neckW * 0.45 * rScale,
                hemY + 9
              );
              ctx.quadraticCurveTo(hemCx, hemY + 11, hemCx - neckW * 0.45 * lScale, hemY + 9);
              ctx.quadraticCurveTo(-neckW * 1.02 * lScale, hemY + 6, -cheekW * 0.96 * lScale, m.faceLocalY + 9);
              ctx.bezierCurveTo(
                -cheekW * 1.02 * lScale,
                topY + 18,
                domePeakX - cheekW * 0.7 * lScale,
                topY - 1,
                domePeakX,
                topY
              );
            } else {
              // fluffy_puff: organic scalloped cloud curls with 3/4 asymmetry
              const hemY = m.neckLocalY + 9;
              ctx.moveTo(domePeakX, topY);
              ctx.bezierCurveTo(
                domePeakX + cheekW * 0.65 * rScale,
                topY - 3,
                cheekW * 1.08 * rScale,
                topY + 10,
                cheekW * 1.06 * rScale,
                m.faceLocalY - 3
              );
              ctx.quadraticCurveTo(
                cheekW * 1.18 * rScale,
                m.faceLocalY + 10,
                cheekW * 1.0 * rScale,
                m.faceLocalY + 17
              );
              ctx.quadraticCurveTo(
                neckW * 1.14 * rScale,
                hemY + 4,
                hemCx + neckW * 0.68 * rScale,
                hemY + 8
              );
              ctx.quadraticCurveTo(hemCx + neckW * 0.3 * rScale, hemY + 14, hemCx, hemY + 9);
              ctx.quadraticCurveTo(
                hemCx - neckW * 0.3 * lScale,
                hemY + 14,
                -neckW * 0.68 * lScale,
                hemY + 8
              );
              ctx.quadraticCurveTo(-neckW * 1.14 * lScale, hemY + 4, -cheekW * 1.0 * lScale, m.faceLocalY + 17);
              ctx.quadraticCurveTo(-cheekW * 1.18 * lScale, m.faceLocalY + 10, -cheekW * 1.06 * lScale, m.faceLocalY - 3);
              ctx.bezierCurveTo(
                -cheekW * 1.08 * lScale,
                topY + 10,
                domePeakX - cheekW * 0.65 * lScale,
                topY - 3,
                domePeakX,
                topY
              );
            }
            ctx.closePath();
          };

          // Twin buns with independent staggered secondary bounce & lag
          if (style === 'low_buns') {
            for (const side of [-1, 1]) {
              const isNearSide = isFront ? side === -1 : side === 1;
              const bunWave = Math.sin(frame.phase * Math.PI * 2 + (side < 0 ? 0 : 1.7));
              const bunLagX = clamp((frame.hairTipLagRad ?? frame.hairLagRad) * 9.5 + bunWave * 1.1, -4, 4) * physics.hairBounce;
              const bunBobY = (bunWave * 1.4 + Math.abs(frame.hairLagRad) * 3.5) * physics.hairBounce;
              const bx =
                (isFront
                  ? side * (cheekW * (isNearSide ? 0.90 : 0.80)) + 2.5
                  : side < 0
                    ? -cheekW * 0.96
                    : cheekW * 0.62) + bunLagX;
              const by =
                m.faceLocalY + (isFront ? (isNearSide ? 14 : 11) : isNearSide ? 14 : 10) + bunBobY;
              const br = isNearSide ? 12.8 : 10.6;
              ctx.save();
              ctx.beginPath();
              ctx.arc(bx, by, br, 0, Math.PI * 2);
              const bunGrad = ctx.createRadialGradient(bx - 2, by - 3, 2, bx, by, br + 1);
              bunGrad.addColorStop(0, shadeHex(hairHex, isNearSide ? 22 : 12));
              bunGrad.addColorStop(1, shadeHex(hairHex, isNearSide ? -20 : -28));
              ctx.fillStyle = bunGrad;
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
              // Cozy fabric hair tie hugging the bun base + swirl coil highlight
              ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(bx, by, br * 0.56, -Math.PI * 0.8, Math.PI * 0.5);
              ctx.stroke();
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#8A929A' : shadeHex(wardrobe.apronHex, 8);
              ctx.lineWidth = 3.0;
              ctx.beginPath();
              ctx.arc(bx - side * 5.2, by - 1, 6.2, side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35, side > 0 ? Math.PI * 1.35 : Math.PI * 0.35);
              ctx.stroke();
              ctx.restore();
            }
          }

          traceBackHair();
          ctx.fill();
          ctx.save();
          ctx.clip();
          applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
          const endY = style === 'soft_bob' ? m.faceLocalY + 38 : m.faceLocalY + 28;
          drawHairSheenAndStrands(ctx, {
            hairHex,
            topY,
            endY,
            halfW: cheekW,
            isFront,
            hasHat,
            cx: isFront ? 3.5 : -11.5,
            waveAmp: style === 'fluffy_puff' ? 6.0 : 2.2,
            strandFracs: [-0.62, -0.28, 0.08, 0.42, 0.68],
            shadeHex,
          });
          ctx.restore();
          traceBackHair();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.stroke();

          void l;
          ctx.restore();
        });
        break;
      }

      case 'L04': {
        withLayerOpacity('L04', () => {
          const l = frame.layers.L04;
          drawNubArm(
            ctx,
            l.x,
            l.y,
            l.rotation,
            m.upperArmLength,
            m.forearmLength,
            armBaseFill,
            armPattern,
            inkHex,
            inkW,
            finish,
            patterns,
            true,
            wardrobe.garmentStyle !== 'none' ? woolHex : undefined,
            frame.farElbowBendRad,
            wristwearCfg ? { ...wristwearCfg, h: extHelpers } : undefined,
            isFront,
            isSeamlessUnclad
          );
        });
        // Split off-hand prop (Z04b Front / Z03b Back) right after Far Nub Arm
        if (wardrobe.offHandPropStyle !== 'none') {
          withLayerOpacity('L12', () => {
            const fh = frame.nodes.farHand;
            drawHeldProp(
              ctx,
              wardrobe.offHandPropStyle,
              fh.x,
              fh.y,
              fh.rotation,
              inkHex,
              inkW,
              finish,
              {
                isOffHand: true,
                isFront,
                handColorHex: shadeHex(woolHex, -18),
                propAutoLevel: physics.propAutoLevel,
              }
            );
          });
        }
        break;
      }

      case 'L05': {
        withLayerOpacity('L05', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          traceCurvedCapsule(ctx, m);

          const sunLocalX = lightingPass ? lightingPass.sunDirX * frame.mirrorX : isFront ? -0.45 : -0.6;
          if (lightingPass?.flattenMicroNoise) {
            // Flat-shaded Ligne Claire / Clay vector base fill (zero radial micro-blur)
            ctx.fillStyle = woolHex;
            ctx.fill();
          } else {
            // Painterly directional studio lighting across head dome & plush pear belly
            const radGrad = ctx.createRadialGradient(
              sunLocalX * m.baseHalfW * 0.42,
              m.crownLocalY + m.bodyHeight * 0.22,
              6,
              isFront ? 2 : -2,
              m.crownLocalY + m.bodyHeight * 0.56,
              m.bodyHeight * 0.84
            );
            radGrad.addColorStop(0, shadeHex(woolHex, 18));
            radGrad.addColorStop(0.46, woolHex);
            radGrad.addColorStop(0.82, shadeHex(woolHex, -20));
            radGrad.addColorStop(1, shadeHex(woolHex, -34));
            ctx.fillStyle = radGrad;
            ctx.fill();
          }

          ctx.save();
          ctx.clip();

          if (!lightingPass?.suppressSpecularAndHalo) {
            // Warm sunlit upper-torso belly highlight bloom (non-Ligne Claire modes)
            ctx.save();
            const chestGlow = ctx.createRadialGradient(
              isFront ? 5 : -7,
              m.chestLocalY + 12,
              3,
              isFront ? 3 : -5,
              m.chestLocalY + 16,
              m.baseHalfW * 0.92
            );
            chestGlow.addColorStop(0, 'rgba(255, 251, 242, 0.26)');
            chestGlow.addColorStop(0.6, 'rgba(255, 250, 240, 0.08)');
            chestGlow.addColorStop(1, 'rgba(255, 250, 240, 0)');
            ctx.fillStyle = chestGlow;
            ctx.beginPath();
            ctx.arc(isFront ? 3 : -5, m.chestLocalY + 16, m.baseHalfW * 0.92, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Subtle warm cream highlight crescent on upper-front crown dome (Spec 1 / Spec 3)
          if (lightingPass?.shaderMode === 'ligne_claire' || !lightingPass) {
            ctx.save();
            const hlSign = sunLocalX >= 0 ? 1 : -1;
            const hlGrad = ctx.createRadialGradient(
              hlSign * m.topHalfW * 0.28,
              m.crownLocalY + m.bodyHeight * 0.14,
              2,
              hlSign * m.topHalfW * 0.24,
              m.crownLocalY + m.bodyHeight * 0.18,
              m.cheekHalfW * 0.96
            );
            hlGrad.addColorStop(0, 'rgba(255, 252, 244, 0.34)');
            hlGrad.addColorStop(0.55, 'rgba(255, 252, 244, 0.10)');
            hlGrad.addColorStop(1, 'rgba(255, 252, 244, 0)');
            ctx.fillStyle = hlGrad;
            ctx.beginPath();
            ctx.arc(hlSign * m.topHalfW * 0.24, m.crownLocalY + m.bodyHeight * 0.18, m.cheekHalfW * 0.96, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Soft under-chin shadow toned gently on seamless zero-pinch capsule
          ctx.save();
          ctx.translate(isFront ? 2.4 : -2.4, m.neckLocalY + 2.8);
          ctx.scale(1, 0.32);
          const neckR = m.neckHalfW * 1.12;
          const neckShade = ctx.createRadialGradient(0, 0, neckR * 0.08, 0, 0, neckR);
          neckShade.addColorStop(0, isSeamlessUnclad ? 'rgba(116, 82, 54, 0.08)' : 'rgba(92, 62, 38, 0.18)');
          neckShade.addColorStop(0.55, isSeamlessUnclad ? 'rgba(116, 82, 54, 0.03)' : 'rgba(92, 62, 38, 0.08)');
          neckShade.addColorStop(1, 'rgba(92, 62, 38, 0)');
          ctx.fillStyle = neckShade;
          ctx.beginPath();
          ctx.arc(0, 0, neckR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Soft sculpted curved shadow band hugging lower belly & away silhouette rim (no harsh diagonal slice!)
          ctx.save();
          const shadowSideSign = sunLocalX >= 0 ? -1 : 1;
          const rimShHex = lightingPass?.shadeHex ?? '#6B4E37';
          if (lightingPass?.shaderMode === 'ligne_claire' || !lightingPass) {
            const softRimA = lightingPass ? clamp(lightingPass.shadeAlpha * 0.68, 0.07, 0.14) : 0.11;
            const bellyRim = ctx.createRadialGradient(
              -shadowSideSign * m.baseHalfW * 0.22,
              m.crownLocalY + m.bodyHeight * 0.36,
              m.baseHalfW * 0.56,
              shadowSideSign * m.baseHalfW * 0.12,
              m.crownLocalY + m.bodyHeight * 0.44,
              m.bodyHeight * 0.68
            );
            bellyRim.addColorStop(0, hexToRgba(rimShHex, 0));
            bellyRim.addColorStop(0.66, hexToRgba(rimShHex, 0));
            bellyRim.addColorStop(0.84, hexToRgba(rimShHex, softRimA * 0.85));
            bellyRim.addColorStop(1, hexToRgba(rimShHex, softRimA * 1.25));
            ctx.fillStyle = bellyRim;
            ctx.fillRect(-m.baseHalfW * 1.6, m.crownLocalY - 12, m.baseHalfW * 3.2, m.bodyHeight + 28);
          } else if (lightingPass.shaderMode === 'storybook_toon') {
            ctx.fillStyle = hexToRgba(lightingPass.shadeHex, clamp(lightingPass.shadeAlpha * 0.72, 0.08, 0.18));
            ctx.beginPath();
            ctx.ellipse(
              shadowSideSign * m.baseHalfW * 0.88,
              m.crownLocalY + m.bodyHeight * 0.58,
              m.baseHalfW * 0.52,
              m.bodyHeight * 0.58,
              shadowSideSign * -0.05,
              0,
              Math.PI * 2
            );
            ctx.fill();
          } else {
            ctx.translate(shadowSideSign * m.baseHalfW * 0.36, m.bottomLocalY - 3);
            ctx.scale(1, 0.72);
            const bellyR = m.baseHalfW * 1.28;
            const bellyShade = ctx.createRadialGradient(0, 0, bellyR * 0.12, 0, 0, bellyR);
            const shHex = lightingPass.shadeHex;
            const shA = lightingPass.shadeAlpha;
            bellyShade.addColorStop(0, hexToRgba(shHex, shA));
            bellyShade.addColorStop(0.58, hexToRgba(shHex, shA * 0.42));
            bellyShade.addColorStop(1, hexToRgba(shHex, 0));
            ctx.fillStyle = bellyShade;
            ctx.beginPath();
            ctx.arc(0, 0, bellyR, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Clean smooth body fill: zero textures, zero curved highlight line strokes, zero fuzzy halos
          ctx.restore();

          // Skip closed belly stroke on seamless unclad bodies so legs & far arm join continuously
          if (!isSeamlessUnclad) {
            traceCurvedCapsule(ctx, m);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.lineJoin = 'round';
            ctx.stroke();
          }

          ctx.restore();

          // Seamless hip-to-leg contiguous blend for unclad bodies:
          // farFoot stays softly behind the rounded belly arch; nearFoot blends cleanly at its hip fold!
          if (isSeamlessUnclad && isLayerVisible('L02')) {
            drawBareLegFill(frame.nodes.nearFoot, frame.nodes.nearHip, false, true);
          }
        });
        break;
      }

      case 'L06': {
        const outerwearStyle = wardrobe.outerwearStyle ?? 'none';
        if (wardrobe.garmentStyle === 'none' && outerwearStyle === 'none') break;
        withLayerOpacity('L06', () => {
          const com = frame.nodes.bodyCom;
          const style = wardrobe.garmentStyle;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          const drawOuterIfSet = () => {
            if (outerwearStyle !== 'none') {
              drawOuterwear({
                ctx,
                style: outerwearStyle,
                m,
                colorHex: outerwearHex,
                pattern: wardrobe.outerwearPattern ?? 'felted_wool',
                inkHex,
                inkW,
                isFront,
                finish,
                h: extHelpers,
              });
            }
          };

          if (style === 'none') {
            drawOuterIfSet();
            ctx.restore();
            return;
          }

          const garmentArgs = {
            ctx,
            style,
            m,
            colorHex: garmentHex,
            pattern: wardrobe.garmentPattern,
            woolHex,
            inkHex,
            inkW,
            isFront,
            finish,
            h: extHelpers,
          };
          if (
            drawExtendedGarment(garmentArgs) ||
            drawAtelierGarment(garmentArgs) ||
            drawAllAgesGarment(garmentArgs)
          ) {
            drawOuterIfSet();
            ctx.restore();
            return;
          }

          // Direction-aware collar tracking curved spine & body width across all archetypes
          const collarY = m.chestLocalY - (style === 'turtleneck' ? 11 : 7) + (isFront ? 0 : -1.5);
          const collarDrop = isFront ? (style === 'cardigan' ? 11.5 : 9.0) : -3.5;
          const collarBand = bodyAdapt.bandAt(collarY);
          const collarCenterX = collarBand.cx + (isFront ? 9.0 : -10.5);
          const hemY = m.bottomLocalY + 5;
          const collarHalfW = collarBand.hw + 1.5;

          // Clip strictly inside the seamless teardrop capsule contour
          ctx.save();
          traceCurvedCapsule(ctx, m);
          ctx.clip();

          // Soft ambient drop shadow cast upward onto wool under the collar
          ctx.strokeStyle = 'rgba(56, 36, 22, 0.14)';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(-collarHalfW - 4, collarY - 1);
          ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop - 1, collarHalfW + 4, collarY - 1);
          ctx.stroke();

          // 3D painterly cylindrical wrap fill matching Anchor 1 & 2 top-left key light
          const baseGrad = ctx.createRadialGradient(
            isFront ? -m.baseHalfW * 0.24 : -m.baseHalfW * 0.34,
            collarY + 14,
            4,
            isFront ? 2 : -2,
            (collarY + hemY) * 0.54,
            m.baseHalfW * 1.48
          );
          baseGrad.addColorStop(0, shadeHex(garmentHex, 18));
          baseGrad.addColorStop(0.52, garmentHex);
          baseGrad.addColorStop(0.86, shadeHex(garmentHex, -18));
          baseGrad.addColorStop(1, shadeHex(garmentHex, -28));

          ctx.fillStyle = baseGrad;
          ctx.beginPath();
          ctx.moveTo(-m.baseHalfW - 8, collarY);
          ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop, m.baseHalfW + 8, collarY);
          ctx.lineTo(m.baseHalfW + 8, hemY);
          ctx.lineTo(-m.baseHalfW - 8, hemY);
          ctx.closePath();
          ctx.fill();

          applyPatternOverlay(ctx, wardrobe.garmentPattern, finish, patterns);

          // Soft sculpted lower-belly & opposite-flank core shadow
          ctx.save();
          ctx.translate(isFront ? -m.baseHalfW * 0.34 : m.baseHalfW * 0.34, m.bottomLocalY - 4);
          ctx.scale(1, 0.68);
          const gBellyR = m.baseHalfW * 1.18;
          const gBellyShade = ctx.createRadialGradient(0, 0, gBellyR * 0.1, 0, 0, gBellyR);
          gBellyShade.addColorStop(0, 'rgba(66, 42, 26, 0.22)');
          gBellyShade.addColorStop(0.6, 'rgba(66, 42, 26, 0.08)');
          gBellyShade.addColorStop(1, 'rgba(66, 42, 26, 0)');
          ctx.fillStyle = gBellyShade;
          ctx.beginPath();
          ctx.arc(0, 0, gBellyR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Warm sunlit upper-chest rim highlight
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.24)';
          ctx.lineWidth = 3.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-collarHalfW * 0.64, collarY + 8.5);
          ctx.quadraticCurveTo(collarCenterX + 3, collarY + collarDrop + 8.5, collarHalfW * 0.7, collarY + 6.5);
          ctx.stroke();

          // Cardigan open V-placket with warm contrasting oatmeal-linen scoop tee & softly curved lapels
          if (style === 'cardigan' && isFront) {
            const cx = collarCenterX;
            const openTopHW = clamp(collarHalfW * 0.42, 12.0, 16.0);
            const openMidHW = openTopHW * 0.80;
            const openBotHW = openTopHW * 0.56;
            const teeFill = finish === 'GREYSCALE_STUDY' ? '#C4CBD2' : '#D9CABA';

            // Exact Y along the quadratic cardigan neckline Q(collarCenterX, collarY + collarDrop)
            // so the inner tee & knitted placket NEVER poke upward above the green collar edge.
            const neckSpanW = m.baseHalfW + 8;
            const neckYAtX = (x: number): number => {
              const halfSpan = Math.max(1, neckSpanW);
              // Approximate parameter u in [-1..1] along the symmetric neckline curve
              const u = clamp(x / halfSpan, -1, 1);
              const t = (u + 1) * 0.5;
              const ctrlX = cx;
              // Quadratic Bezier Y(t) with endpoints at collarY and control point at collarY + collarDrop
              void ctrlX;
              return collarY + 2 * (1 - t) * t * collarDrop;
            };

            const leftTopX = cx - openTopHW - 1.8;
            const rightTopX = cx + openTopHW + 1.8;
            const leftTopY = neckYAtX(leftTopX);
            const rightTopY = neckYAtX(rightTopX);
            const scoopLowY = Math.max(leftTopY, rightTopY) + 12.0;

            // Clip inner tee and lapel trim strictly below the cardigan neckline & inside capsule
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(-m.baseHalfW - 8, collarY);
            ctx.quadraticCurveTo(cx, collarY + collarDrop, m.baseHalfW + 8, collarY);
            ctx.lineTo(m.baseHalfW + 8, hemY);
            ctx.lineTo(-m.baseHalfW - 8, hemY);
            ctx.closePath();
            ctx.clip();

            // Inner oatmeal tee shaped cleanly with a rounded U-scoop collar starting flush at neckline
            const teeGrad = ctx.createLinearGradient(cx, Math.min(leftTopY, rightTopY), cx, hemY);
            teeGrad.addColorStop(0, shadeHex(teeFill, -12));
            teeGrad.addColorStop(0.24, teeFill);
            teeGrad.addColorStop(0.78, shadeHex(teeFill, -5));
            teeGrad.addColorStop(1, shadeHex(teeFill, -16));
            ctx.fillStyle = teeGrad;
            ctx.beginPath();
            ctx.moveTo(leftTopX, leftTopY - 0.5);
            ctx.quadraticCurveTo(cx, scoopLowY, rightTopX, rightTopY - 0.5);
            ctx.quadraticCurveTo(cx + openMidHW + 2.0, m.chestLocalY + 26, cx + openBotHW, hemY);
            ctx.lineTo(cx - openBotHW, hemY);
            ctx.quadraticCurveTo(cx - openMidHW - 2.0, m.chestLocalY + 26, leftTopX, leftTopY - 0.5);
            ctx.closePath();
            ctx.fill();

            // Soft curved rib trim band right along the U-scoop collar
            ctx.strokeStyle = shadeHex(teeFill, -32);
            ctx.lineWidth = Math.max(1.3, bodyAdapt.outlineWidth(wardrobe.inkWidth, 'detail') * 0.92);
            ctx.beginPath();
            ctx.moveTo(leftTopX + 0.6, leftTopY + 1.0);
            ctx.quadraticCurveTo(cx, scoopLowY + 1.2, rightTopX - 0.6, rightTopY + 1.0);
            ctx.stroke();

            // Subtle lapel cast shadows draping inward over undershirt
            ctx.strokeStyle = 'rgba(54, 34, 22, 0.13)';
            ctx.lineWidth = 3.8;
            ctx.beginPath();
            ctx.moveTo(cx - openTopHW - 0.4, leftTopY + 0.8);
            ctx.quadraticCurveTo(cx - openMidHW, m.chestLocalY + 26, cx - openBotHW + 1.0, hemY - 2);
            ctx.moveTo(cx + openTopHW + 0.4, rightTopY + 0.8);
            ctx.quadraticCurveTo(cx + openMidHW, m.chestLocalY + 26, cx + openBotHW - 1.0, hemY - 2);
            ctx.stroke();

            // Soft knitted placket trim band framing the curved cardigan opening
            const placketLW = Math.max(1.25, bodyAdapt.outlineWidth(wardrobe.inkWidth, 'garment') * 0.68);
            ctx.strokeStyle = shadeHex(garmentHex, 12);
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            ctx.moveTo(leftTopX, leftTopY);
            ctx.quadraticCurveTo(cx - openMidHW - 1.6, m.chestLocalY + 26, cx - openBotHW - 0.8, hemY);
            ctx.moveTo(rightTopX, rightTopY);
            ctx.quadraticCurveTo(cx + openMidHW + 1.6, m.chestLocalY + 26, cx + openBotHW + 0.8, hemY);
            ctx.stroke();

            // Smooth curved lapel inner seams
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = placketLW;
            ctx.beginPath();
            ctx.moveTo(leftTopX, leftTopY + 0.5);
            ctx.quadraticCurveTo(cx - openMidHW - 1.6, m.chestLocalY + 26, cx - openBotHW, hemY);
            ctx.moveTo(rightTopX, rightTopY + 0.5);
            ctx.quadraticCurveTo(cx + openMidHW + 1.6, m.chestLocalY + 26, cx + openBotHW, hemY);
            ctx.stroke();

            // Wooden cardigan buttons tucked along the right knitted edge
            ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707780' : '#7E5438';
            for (const by of [collarY + 20, collarY + 33]) {
              ctx.beginPath();
              ctx.arc(cx - openMidHW - 3.6, by, 2.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = 0.95;
              ctx.stroke();
              ctx.fillStyle = 'rgba(255, 246, 232, 0.52)';
              ctx.beginPath();
              ctx.arc(cx - openMidHW - 4.1, by - 0.6, 0.62, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707780' : '#7E5438';
            }
            ctx.restore();
          }

          // Hoodie plump kangaroo pocket, curved drawstrings, or cozy draped rear hood
          if (style === 'hoodie') {
            if (isFront) {
              const px = collarCenterX;
              const py = m.bottomLocalY - 21;
              // Soft pocket drop shadow
              ctx.fillStyle = 'rgba(42, 24, 16, 0.16)';
              ctx.beginPath();
              ctx.roundRect(px - 18.5, py + 2, 37, 15, [5, 5, 8, 8]);
              ctx.fill();
              // Curved pouch
              ctx.fillStyle = shadeHex(garmentHex, -10);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.78;
              ctx.beginPath();
              ctx.moveTo(px - 13, py);
              ctx.quadraticCurveTo(px, py + 2.5, px + 13, py);
              ctx.quadraticCurveTo(px + 20, py + 7, px + 17.5, py + 15);
              ctx.quadraticCurveTo(px, py + 18, px - 17.5, py + 15);
              ctx.quadraticCurveTo(px - 20, py + 7, px - 13, py);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Topstitched pocket border
              ctx.save();
              ctx.setLineDash([2, 2.2]);
              ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(px - 11.5, py + 2.2);
              ctx.quadraticCurveTo(px, py + 4.4, px + 11.5, py + 2.2);
              ctx.stroke();
              ctx.restore();
              // Cozy curved drawstrings with metal grommets & rounded aglets
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707780' : '#4E382A';
              ctx.beginPath();
              ctx.arc(px - 5, collarY + 5, 1.5, 0, Math.PI * 2);
              ctx.arc(px + 5, collarY + 5, 1.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#E8ECEF' : '#F6EEE1';
              ctx.lineWidth = 2.1;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(px - 5, collarY + 5);
              ctx.quadraticCurveTo(px - 7.5, collarY + 11, px - 5.5, collarY + 16);
              ctx.moveTo(px + 5, collarY + 5);
              ctx.quadraticCurveTo(px + 8, collarY + 11, px + 6.5, collarY + 15.5);
              ctx.stroke();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#C0C6CC' : '#DFB45E';
              ctx.beginPath();
              ctx.arc(px - 5.5, collarY + 16, 1.3, 0, Math.PI * 2);
              ctx.arc(px + 6.5, collarY + 15.5, 1.3, 0, Math.PI * 2);
              ctx.fill();
            } else {
              // Draped plush rear hood flowing seamlessly from the upward-curving rear neckline
              const hx = collarCenterX;
              const hoodTopY = collarY + collarDrop * 0.55;
              ctx.fillStyle = 'rgba(38, 22, 16, 0.2)';
              ctx.beginPath();
              ctx.moveTo(hx - 27, hoodTopY + 2);
              ctx.quadraticCurveTo(hx, collarY + 26, hx + 27, hoodTopY + 2);
              ctx.closePath();
              ctx.fill();
              const hoodGrad = ctx.createLinearGradient(hx, hoodTopY - 2, hx, collarY + 20);
              hoodGrad.addColorStop(0, shadeHex(garmentHex, 14));
              hoodGrad.addColorStop(1, shadeHex(garmentHex, -16));
              ctx.fillStyle = hoodGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.85;
              ctx.beginPath();
              ctx.moveTo(hx - 26, collarY + 1);
              ctx.bezierCurveTo(hx - 18, collarY + 22, hx + 18, collarY + 22, hx + 26, collarY + 1);
              ctx.quadraticCurveTo(hx, collarY + collarDrop - 2, hx - 26, collarY + 1);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Soft hood center seam
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.24)';
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(hx, collarY + collarDrop * 0.5);
              ctx.lineTo(hx * 0.9, collarY + 15.5);
              ctx.stroke();
            }
          }

          // Café shirt curved button placket + cute rounded turn-down collar petals (or rear yoke seam in NE/NW)
          if (style === 'cafe_shirt') {
            const cx = collarCenterX;
            if (isFront) {
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.65;
              ctx.beginPath();
              ctx.moveTo(cx, collarY + 6.5);
              ctx.quadraticCurveTo(cx + 2.5, m.chestLocalY + 26, cx - 1, hemY - 6);
              ctx.stroke();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#E4E8EC' : '#F8F2E7';
              for (const [bx, by] of [
                [cx + 1.1, collarY + 17],
                [cx + 1.4, collarY + 29],
              ]) {
                ctx.beginPath();
                ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
              // Cute rounded collar flaps foreshortened on far side
              ctx.fillStyle = shadeHex(garmentHex, 14);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.78;
              for (const side of [-1, 1]) {
                const reach = side > 0 ? 14 : 18;
                ctx.beginPath();
                ctx.moveTo(cx, collarY + 7.2);
                ctx.quadraticCurveTo(cx + side * reach * 0.65, collarY + 14.5, cx + side * reach, collarY + 4.0);
                ctx.quadraticCurveTo(cx + side * reach * 0.5, collarY + 1.2, cx, collarY + 7.2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
              }
            } else {
              // Rear shirt yoke & center box pleat seam facing camera-back
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.24)';
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(-m.midHalfW - 2, collarY + 9);
              ctx.quadraticCurveTo(cx, collarY + 6.5, m.midHalfW + 2, collarY + 9);
              ctx.moveTo(cx, collarY + 7.5);
              ctx.lineTo(cx * 0.85, hemY - 6);
              ctx.stroke();
            }
          }

          // Cozy curved ribbed bottom cuff hugging the rounded lower belly/back
          if (style === 'knit_sweater' || style === 'hoodie' || style === 'turtleneck' || style === 'cardigan') {
            const cuffTopY = m.bottomLocalY - 9;
            const cuffDrop = isFront ? 5.8 : -2.2;
            ctx.fillStyle = shadeHex(garmentHex, -12);
            ctx.beginPath();
            ctx.moveTo(-m.baseHalfW - 4, cuffTopY);
            ctx.quadraticCurveTo(collarCenterX, cuffTopY + cuffDrop, m.baseHalfW + 4, cuffTopY);
            ctx.lineTo(m.baseHalfW + 4, hemY + 4);
            ctx.lineTo(-m.baseHalfW - 4, hemY + 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.28)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-m.baseHalfW - 2, cuffTopY);
            ctx.quadraticCurveTo(collarCenterX, cuffTopY + cuffDrop, m.baseHalfW + 2, cuffTopY);
            ctx.stroke();
            // Subtle vertical knit rib ticks foreshortened in 3/4 along hem
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.16)';
            for (const f of [-0.82, -0.56, -0.28, 0.02, 0.34, 0.68]) {
              const rx = collarCenterX + f * m.baseHalfW * (f > 0 && !isFront ? 0.76 : 0.96);
              const tArc = (1 - Math.min(1, Math.abs(rx - collarCenterX) / Math.max(1, m.baseHalfW)));
              const ryTop = cuffTopY + 2.5 + cuffDrop * 0.45 * tArc;
              ctx.beginPath();
              ctx.moveTo(rx, ryTop);
              ctx.lineTo(rx * 0.98, m.bottomLocalY + 2.5);
              ctx.stroke();
            }
          }

          // Chunky curved crew-neck rib collar on Knit Sweater
          if (style === 'knit_sweater') {
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.88;
            ctx.fillStyle = shadeHex(garmentHex, 6);
            ctx.beginPath();
            ctx.moveTo(-collarHalfW - 3, collarY - 1);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop - 2, collarHalfW + 3, collarY - 1);
            ctx.lineTo(collarHalfW + 3, collarY + 5);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop + 5, -collarHalfW - 3, collarY + 5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (style !== 'turtleneck' && !(style === 'cardigan' && isFront)) {
            // Subtle curved neckline seam (lighter stroke prevents false "big chin" contour beneath the face)
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = Math.max(1.25, bodyAdapt.outlineWidth(wardrobe.inkWidth, 'detail') * 0.92);
            ctx.beginPath();
            ctx.moveTo(-collarHalfW - 1, collarY + 0.5);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop * 0.68, collarHalfW + 1, collarY + 0.5);
            ctx.stroke();
          }

          ctx.restore();

          // Re-stroke outer capsule border cleanly with subtle pressed-felt micro-halo
          if (activeRenderMedium === 'felted_wool' && finish !== 'GREYSCALE_STUDY') {
            traceCurvedCapsule(ctx, m);
            ctx.save();
            ctx.globalAlpha *= 0.12;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW + 1.4;
            ctx.lineJoin = 'round';
            ctx.stroke();
            ctx.restore();
          }
          traceCurvedCapsule(ctx, m);
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Plush oversized ribbed roll collar for Turtleneck (extends +2.5px proud for snug knit volume!)
          if (style === 'turtleneck') {
            const rollW = collarHalfW + 2.8;
            const rollDrop = isFront ? 10 : -3.2;
            // Soft shadow under collar roll onto sweater
            ctx.strokeStyle = 'rgba(34, 22, 16, 0.24)';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(-rollW + 2, collarY + 5.5);
            ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop + 7, rollW - 2, collarY + 5.5);
            ctx.stroke();

            const rollGrad = ctx.createLinearGradient(-rollW, collarY - 8, rollW, collarY + 8);
            rollGrad.addColorStop(0, shadeHex(garmentHex, -16));
            rollGrad.addColorStop(0.55, shadeHex(garmentHex, 14));
            rollGrad.addColorStop(1, shadeHex(garmentHex, -18));
            const traceRoll = () => {
              ctx.beginPath();
              ctx.moveTo(-rollW, collarY - 5);
              ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop - 10, rollW, collarY - 5);
              ctx.quadraticCurveTo(rollW + 2.6, collarY + 1.5, rollW - 1, collarY + 6.5);
              ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop + 5.5, -rollW + 1, collarY + 6.5);
              ctx.quadraticCurveTo(-rollW - 2.6, collarY + 1.5, -rollW, collarY - 5);
              ctx.closePath();
            };
            ctx.fillStyle = rollGrad;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            traceRoll();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            // Soft vertical knit pleats curving around the 3/4 off-center neck roll
            ctx.strokeStyle = 'rgba(32, 20, 14, 0.22)';
            ctx.lineWidth = 1.25;
            for (const f of [-0.72, -0.44, -0.14, 0.18, 0.52]) {
              const xTop = collarCenterX + f * rollW * (f > 0 && !isFront ? 0.72 : 0.95);
              if (xTop < -rollW * 1.05 || xTop > rollW * 1.05) continue;
              ctx.beginPath();
              ctx.moveTo(xTop, collarY + rollDrop * 0.35 - 6);
              ctx.quadraticCurveTo(xTop + (isFront ? 1.5 : -2.0), collarY + rollDrop * 0.55, xTop * 0.98, collarY + rollDrop + 5);
              ctx.stroke();
            }
            ctx.restore();
            traceRoll();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            ctx.stroke();
          }

          if (outerwearStyle !== 'none') {
            drawOuterwear({
              ctx,
              style: outerwearStyle,
              m,
              colorHex: outerwearHex,
              pattern: wardrobe.outerwearPattern ?? 'felted_wool',
              inkHex,
              inkW,
              isFront,
              finish,
              h: extHelpers,
            });
          }

          ctx.restore();
        });
        break;
      }

      case 'L07': {
        const neckwearStyle = wardrobe.neckwearStyle ?? 'none';
        const waistBeltStyle = wardrobe.waistBeltStyle ?? 'none';
        if (
          wardrobe.apronStyle === 'none' &&
          wardrobe.scarfOrBagStyle === 'none' &&
          neckwearStyle === 'none' &&
          waistBeltStyle === 'none'
        ) {
          break;
        }
        withLayerOpacity('L07', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation + frame.apronLagRad * 0.22);
          ctx.scale(com.scaleX, com.scaleY);

          // 1. Apron Overlay (Snug curved canvas wrap + soft cast shadows + sculpted rear bow)
          const apronArgs = {
            ctx,
            style: wardrobe.apronStyle,
            m,
            colorHex: apronHex,
            pattern: wardrobe.apronPattern,
            inkHex,
            inkW,
            isFront,
            finish,
            h: extHelpers,
          };
          if (
            wardrobe.apronStyle !== 'none' &&
            !drawExtendedApron(apronArgs) &&
            !drawAtelierApron(apronArgs) &&
            !drawAllAgesApron(apronArgs)
          ) {
            const isBib = wardrobe.apronStyle === 'bib_apron';
            const waistY = m.chestLocalY + 12;
            const apronBottomY = m.bottomLocalY + 2;
            const waistBand = bodyAdapt.bandAt(waistY);
            const chestBand = bodyAdapt.bandAt(m.chestLocalY);
            const shoulderExitY = m.chestLocalY - 12;
            const shoulderBand = bodyAdapt.bandAt(shoulderExitY);
            const bibHalfW = clamp(chestBand.hw * 0.47, 13.5, 22.5);
            const cx = waistBand.cx + (isFront ? chestBand.hw * 0.16 : -chestBand.hw * 0.2);

            ctx.save();
            traceCurvedCapsule(ctx, m);
            ctx.clip();

            if (isFront) {
              // Adaptive bib shoulder straps anchored cleanly from bib corners to outer curved shoulder edges
              if (isBib) {
                const leftStrapTopX = Math.min(shoulderBand.left + 2.5, cx - bibHalfW - 4.5);
                const rightStrapTopX = Math.max(shoulderBand.right - 2.5, cx + bibHalfW + 4.5);
                const strapMidY = (waistY - 11 + shoulderExitY) * 0.5;

                // Soft contact shadow under straps
                ctx.strokeStyle = 'rgba(42, 24, 16, 0.18)';
                ctx.lineWidth = 7.4;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(cx - bibHalfW + 1.5, waistY - 10.5);
                ctx.quadraticCurveTo(
                  (cx - bibHalfW + leftStrapTopX) * 0.5 - 2.2,
                  strapMidY,
                  leftStrapTopX - 3.5,
                  shoulderExitY - 1.5
                );
                ctx.moveTo(cx + bibHalfW - 1.5, waistY - 10.5);
                ctx.quadraticCurveTo(
                  (cx + bibHalfW + rightStrapTopX) * 0.5 + 2.2,
                  strapMidY,
                  rightStrapTopX + 3.5,
                  shoulderExitY - 1.5
                );
                ctx.stroke();

                ctx.strokeStyle = inkHex;
                ctx.lineWidth = Math.max(5.2, inkW * 2.65);
                ctx.stroke();
                ctx.strokeStyle = shadeHex(apronHex, 10);
                ctx.lineWidth = Math.max(2.6, inkW * 1.38);
                ctx.stroke();
              }

              // Soft cast shadow beneath apron edge onto torso
              ctx.fillStyle = 'rgba(38, 22, 16, 0.16)';
              ctx.beginPath();
              if (isBib) {
                ctx.moveTo(cx - bibHalfW - 2.5, waistY - 11.5);
                ctx.quadraticCurveTo(cx, waistY - 7.8, cx + bibHalfW + 2.5, waistY - 11.5);
                ctx.quadraticCurveTo(cx + bibHalfW + 7.5, waistY - 1, m.baseHalfW + 5, waistY + 5);
                ctx.lineTo(m.baseHalfW + 3, apronBottomY + 2);
                ctx.lineTo(-m.baseHalfW - 3, apronBottomY + 2);
                ctx.lineTo(-m.baseHalfW - 4, waistY + 5);
                ctx.quadraticCurveTo(cx - bibHalfW - 7.5, waistY - 1, cx - bibHalfW - 2.5, waistY - 11.5);
              } else {
                ctx.roundRect(-m.baseHalfW - 2, waistY + 1, (m.baseHalfW + 2) * 2, apronBottomY - waistY + 2, 4);
              }
              ctx.closePath();
              ctx.fill();

              // Volumetric 3D linen apron panel with warm top-left key light
              const grad = ctx.createRadialGradient(cx - 8, waistY + 8, 4, cx, waistY + 24, m.baseHalfW * 1.25);
              grad.addColorStop(0, shadeHex(apronHex, 16));
              grad.addColorStop(0.58, apronHex);
              grad.addColorStop(1, shadeHex(apronHex, -20));
              ctx.fillStyle = grad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = bodyAdapt.outlineWidth(wardrobe.inkWidth, 'garment');

              const traceApron = () => {
                ctx.beginPath();
                if (isBib) {
                  ctx.moveTo(cx - bibHalfW, waistY - 11.8);
                  ctx.quadraticCurveTo(cx, waistY - 8.2, cx + bibHalfW, waistY - 11.8);
                  ctx.quadraticCurveTo(cx + bibHalfW + 5.2, waistY - 1.5, m.baseHalfW + 3.5, waistY + 4.5);
                  ctx.lineTo(m.baseHalfW + 3.5, apronBottomY + 1.5);
                  ctx.quadraticCurveTo(cx, apronBottomY + 5.5, -m.baseHalfW - 3.5, apronBottomY + 1.5);
                  ctx.lineTo(-m.baseHalfW - 3.5, waistY + 4.5);
                  ctx.quadraticCurveTo(cx - bibHalfW - 5.2, waistY - 1.5, cx - bibHalfW, waistY - 11.8);
                } else {
                  ctx.moveTo(-m.baseHalfW - 2.0, waistY);
                  ctx.quadraticCurveTo(cx, waistY + 7.2, m.baseHalfW + 2.0, waistY);
                  ctx.lineTo(m.baseHalfW + 2.4, apronBottomY + 1);
                  ctx.quadraticCurveTo(cx, apronBottomY + 4.8, -m.baseHalfW - 2.4, apronBottomY + 1);
                }
                ctx.closePath();
              };

              traceApron();
              ctx.fill();
              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, wardrobe.apronPattern, finish, patterns);

              // Subtle draped linen skirt folds & gentle lower hem warmth (Anchor 1 hand-painted look)
              ctx.save();
              ctx.strokeStyle = 'rgba(54, 30, 18, 0.14)';
              ctx.lineWidth = 2.6;
              ctx.lineCap = 'round';
              for (const fx of [cx - 17, cx + 16]) {
                ctx.beginPath();
                ctx.moveTo(fx, waistY + 6);
                ctx.quadraticCurveTo(fx + (fx < cx ? -2.2 : 2.2), (waistY + apronBottomY) * 0.56, fx + (fx < cx ? -1.4 : 1.4), apronBottomY - 2);
                ctx.stroke();
              }
              ctx.restore();

              // Curved waist band accent on waist apron
              if (!isBib) {
                ctx.fillStyle = shadeHex(apronHex, -12);
                ctx.beginPath();
                ctx.moveTo(-m.baseHalfW - 2, waistY - 1);
                ctx.quadraticCurveTo(cx, waistY + 6.5, m.baseHalfW + 2, waistY - 1);
                ctx.lineTo(m.baseHalfW + 2, waistY + 7);
                ctx.quadraticCurveTo(cx, waistY + 14.5, -m.baseHalfW - 2, waistY + 7);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.72;
                ctx.stroke();
              }

              // Delicate dashed linen stitching along bib edge
              if (isBib) {
                ctx.save();
                ctx.setLineDash([2.2, 2.2]);
                ctx.strokeStyle = 'rgba(255, 244, 226, 0.34)';
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(cx - 15.2, waistY - 9.2);
                ctx.quadraticCurveTo(cx, waistY - 5.8, cx + 15.2, waistY - 9.2);
                ctx.stroke();
                ctx.restore();
              }
              ctx.restore();

              traceApron();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.stroke();

              // Clean rounded front stitched pocket matching Anchor 1 baristas (no loud yellow stick)
              if (isBib) {
                ctx.fillStyle = 'rgba(42, 22, 14, 0.16)';
                ctx.beginPath();
                ctx.roundRect(cx - 12.2, waistY + 10.5, 24.4, 15.5, [2.5, 2.5, 7, 7]);
                ctx.fill();
                const pktGrad = ctx.createLinearGradient(cx - 12, waistY + 8, cx + 12, waistY + 23);
                pktGrad.addColorStop(0, shadeHex(apronHex, 6));
                pktGrad.addColorStop(1, shadeHex(apronHex, -14));
                ctx.fillStyle = pktGrad;
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.82;
                ctx.beginPath();
                ctx.roundRect(cx - 12.2, waistY + 8.5, 24.4, 15, [2.5, 2.5, 6.8, 6.8]);
                ctx.fill();
                ctx.stroke();
                // Folded top pocket hem highlight & subtle stitch line
                ctx.strokeStyle = 'rgba(255, 246, 230, 0.36)';
                ctx.lineWidth = 1.05;
                ctx.beginPath();
                ctx.moveTo(cx - 9.8, waistY + 10.7);
                ctx.lineTo(cx + 9.8, waistY + 10.7);
                ctx.stroke();
                ctx.save();
                ctx.setLineDash([1.8, 2.0]);
                ctx.strokeStyle = 'rgba(255, 244, 226, 0.28)';
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.roundRect(cx - 10.2, waistY + 11, 20.4, 10.5, [1, 1, 4.5, 4.5]);
                ctx.stroke();
                ctx.restore();
                // Subtle warm woven craft tab on pocket corner
                ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#C4CAD0' : '#D9B684';
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.roundRect(cx + 6.5, waistY + 9.8, 4.2, 2.8, 1.0);
                ctx.fill();
                ctx.stroke();
              } else {
                // Split café waist pockets with contrast stitch
                ctx.fillStyle = shadeHex(apronHex, -9);
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.78;
                ctx.beginPath();
                ctx.roundRect(cx - 17, waistY + 11, 34, 14, [2, 2, 6, 6]);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx, waistY + 11);
                ctx.lineTo(cx, waistY + 25);
                ctx.stroke();
                ctx.save();
                ctx.setLineDash([1.8, 2.0]);
                ctx.strokeStyle = 'rgba(255, 244, 226, 0.34)';
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.moveTo(cx - 14.5, waistY + 13.5);
                ctx.lineTo(cx + 14.5, waistY + 13.5);
                ctx.stroke();
                ctx.restore();
              }

              // Subtle brushed brass bib rivets
              if (isBib) {
                for (const gx of [cx - 16.0, cx + 16.0]) {
                  ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#DDB46A';
                  ctx.beginPath();
                  ctx.arc(gx, waistY - 10.0, 1.9, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = 'rgba(255, 255, 244, 0.65)';
                  ctx.beginPath();
                  ctx.arc(gx - 0.5, waistY - 10.5, 0.6, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            } else {
              // BACK VIEW (NE / NW): Anchor-1 wrap-around lower apron skirt + over-shoulder X-straps + plump tied rear bow!
              const skirtTopY = waistY + 2;
              const seamX = cx;

              const rearSkirtGrad = ctx.createRadialGradient(cx - 8, skirtTopY + 10, 4, cx, skirtTopY + 20, 48);
              rearSkirtGrad.addColorStop(0, shadeHex(apronHex, 12));
              rearSkirtGrad.addColorStop(0.58, apronHex);
              rearSkirtGrad.addColorStop(1, shadeHex(apronHex, -24));

              ctx.fillStyle = rearSkirtGrad;
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 1.0, skirtTopY);
              ctx.quadraticCurveTo(cx, waistY - 4.5, m.baseHalfW + 1.0, skirtTopY);
              ctx.lineTo(m.baseHalfW + 1.4, apronBottomY + 3);
              ctx.lineTo(-m.baseHalfW - 1.4, apronBottomY + 3);
              ctx.closePath();
              ctx.fill();

              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, wardrobe.apronPattern, finish, patterns);
              // Soft gathered waist fold lines radiating gently from the rear tie
              ctx.strokeStyle = 'rgba(42, 24, 16, 0.14)';
              ctx.lineWidth = 2.2;
              ctx.lineCap = 'round';
              for (const off of [-13, 12]) {
                ctx.beginPath();
                ctx.moveTo(seamX + off * 0.6, waistY + 5);
                ctx.quadraticCurveTo(seamX + off, (waistY + apronBottomY) * 0.58, seamX + off * 1.15, apronBottomY + 2);
                ctx.stroke();
              }
              // Subtle shadow & vertical center-back overlap fold beneath the tied bow
              ctx.strokeStyle = 'rgba(34, 20, 14, 0.22)';
              ctx.lineWidth = 3.8;
              ctx.beginPath();
              ctx.moveTo(seamX + 1.5, waistY + 4);
              ctx.quadraticCurveTo(seamX + 2.4, (waistY + apronBottomY) * 0.55, seamX + 1.0, apronBottomY + 4);
              ctx.stroke();

              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.66;
              ctx.beginPath();
              ctx.moveTo(seamX, waistY + 4);
              ctx.quadraticCurveTo(seamX + 1.0, (waistY + apronBottomY) * 0.55, seamX - 0.5, apronBottomY + 4);
              ctx.stroke();
              ctx.restore();

              // Crossed bib straps continuing over the exact same body-adaptive shoulder edges as front view
              if (isBib) {
                ctx.strokeStyle = 'rgba(38, 22, 16, 0.18)';
                ctx.lineWidth = 8.0;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(shoulderBand.left - 1.5, shoulderExitY);
                ctx.quadraticCurveTo(cx * 0.72, m.chestLocalY + 2, cx + bibHalfW * 0.98, waistY + 4);
                ctx.moveTo(shoulderBand.right + 1.5, shoulderExitY);
                ctx.quadraticCurveTo(cx * 0.72, m.chestLocalY + 2, cx - bibHalfW * 0.98, waistY + 4);
                ctx.stroke();
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = Math.max(5.2, inkW * 2.55);
                ctx.stroke();
                ctx.strokeStyle = shadeHex(apronHex, 6);
                ctx.lineWidth = Math.max(2.6, inkW * 1.35);
                ctx.stroke();
              }
              // Soft under-belt shadow curving UP across the back flanks (NE/NW)
              ctx.fillStyle = 'rgba(38, 22, 16, 0.18)';
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 2, waistY + 4);
              ctx.quadraticCurveTo(cx, waistY - 2, m.baseHalfW + 2, waistY + 4);
              ctx.lineTo(m.baseHalfW + 2, waistY + 11);
              ctx.quadraticCurveTo(cx, waistY + 5, -m.baseHalfW - 2, waistY + 11);
              ctx.closePath();
              ctx.fill();

              // Waist tie belt wrapping snugly across back
              ctx.fillStyle = apronHex;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.85;
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 2, waistY + 2);
              ctx.quadraticCurveTo(cx, waistY - 4.5, m.baseHalfW + 2, waistY + 2);
              ctx.lineTo(m.baseHalfW + 2, waistY + 9.5);
              ctx.quadraticCurveTo(cx, waistY + 3.0, -m.baseHalfW - 2, waistY + 9.5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Plump tied rear bow centered on the rear facing spine (Anchor 1 top-right sink barista)
              const bx = cx;
              const by = waistY + 3.5;
              ctx.fillStyle = 'rgba(34, 18, 12, 0.18)';
              ctx.beginPath();
              ctx.ellipse(bx, by + 3.2, 16, 8, 0, 0, Math.PI * 2);
              ctx.fill();

              // Soft curved ribbon tails swaying with apronLagRad
              ctx.save();
              ctx.translate(bx, by + 2.5);
              ctx.rotate(frame.apronLagRad * 0.9);
              ctx.fillStyle = shadeHex(apronHex, -6);
              ctx.beginPath();
              ctx.moveTo(-2, 0);
              ctx.quadraticCurveTo(-8.5, 7.5, -9.2, 14.5);
              ctx.lineTo(-3.6, 15.2);
              ctx.quadraticCurveTo(-1, 8.2, 0, 3);
              ctx.quadraticCurveTo(2, 8.2, 4.6, 15.2);
              ctx.lineTo(10.2, 13.5);
              ctx.quadraticCurveTo(8.5, 6.5, 2, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();

              // Plump rounded bow loops with warm linen crease
              for (const side of [-1, 1]) {
                ctx.save();
                ctx.translate(bx + side * 8.2, by - 1.2);
                ctx.rotate(side * 0.24);
                const loopGrad = ctx.createRadialGradient(-side * 1.5, -2.2, 1, 0, 0, 9.5);
                loopGrad.addColorStop(0, shadeHex(apronHex, 20));
                loopGrad.addColorStop(1, shadeHex(apronHex, -12));
                ctx.fillStyle = loopGrad;
                ctx.beginPath();
                ctx.ellipse(0, 0, 8.6, 5.4, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = 'rgba(59, 40, 30, 0.26)';
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(-side * 5.4, 0.5);
                ctx.lineTo(side * 2.2, 0);
                ctx.stroke();
                ctx.restore();
              }
              // Center knot
              ctx.beginPath();
              ctx.roundRect(bx - 4.3, by - 4.4, 8.6, 8.8, 4.0);
              ctx.fillStyle = shadeHex(apronHex, -2);
              ctx.fill();
              ctx.stroke();
            }

            ctx.restore();

            // Re-stroke seamless outer capsule ink line with subtle felt micro-halo
            if (activeRenderMedium === 'felted_wool' && finish !== 'GREYSCALE_STUDY') {
              traceCurvedCapsule(ctx, m);
              ctx.save();
              ctx.globalAlpha *= 0.12;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW + 1.4;
              ctx.lineJoin = 'round';
              ctx.stroke();
              ctx.restore();
            }
            traceCurvedCapsule(ctx, m);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.lineJoin = 'round';
            ctx.stroke();
          }

          // 2. Plush Wrap-Around Knit Scarf or Curved Crossbody Satchel (sub-slot inside L07)
          const scarfArgs = {
            ctx,
            style: wardrobe.scarfOrBagStyle,
            m,
            colorHex: scarfHex,
            inkHex,
            inkW,
            isFront,
            finish,
            h: extHelpers,
          };
          if (
            wardrobe.scarfOrBagStyle !== 'none' &&
            (drawExtendedScarfOrBag(scarfArgs) ||
              drawAtelierScarfOrBag(scarfArgs) ||
              drawAllAgesScarfOrBag(scarfArgs))
          ) {
            // Handled by extended/atelier 360° accessory renderer
          } else if (wardrobe.scarfOrBagStyle === 'knit_scarf') {
            // Snugly hugs the sculpted Style 4 neck pinch instead of sitting low across the chest
            const sy = m.neckLocalY + 3.2 + (isFront ? 0.5 : -1.2);
            const scarfHW = getCapsuleHalfWidthAtY(m, sy) + 2.8;
            const arcDrop = isFront ? 8.2 : -3.4;
            const scx = isFront ? 3.5 : -10.0;
            const tx = isFront ? 13.5 : -12.0;

            // Soft under-scarf cast shadow onto torso/sweater
            ctx.fillStyle = 'rgba(34, 20, 14, 0.22)';
            ctx.beginPath();
            ctx.moveTo(-scarfHW + 2, sy + 4.5);
            ctx.quadraticCurveTo(scx, sy + arcDrop + 10, scarfHW - 2, sy + 4.5);
            ctx.lineTo(scarfHW - 2, sy + 10.2);
            ctx.quadraticCurveTo(scx, sy + arcDrop + 14.5, -scarfHW + 2, sy + 10.2);
            ctx.closePath();
            ctx.fill();

            // Hanging fringed scarf tails belong ONLY on the FRONT view (SE / SW)
            if (isFront) {
              ctx.save();
              ctx.translate(tx, sy + arcDrop * 0.65 + 5.5);
              ctx.rotate(frame.apronLagRad * 1.1 - 0.06);

              // Back shorter tail peeking subtly sideways
              ctx.save();
              ctx.rotate(0.22);
              ctx.fillStyle = shadeHex(scarfHex, -18);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.85;
              ctx.beginPath();
              ctx.moveTo(-4.8, 0);
              ctx.quadraticCurveTo(-5.8, 10, -5.2, 18);
              ctx.quadraticCurveTo(0, 20.5, 5.2, 18);
              ctx.quadraticCurveTo(5.8, 10, 4.8, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();

              // Front gently flaring tapered tail with ribbed wool knit & fringe
              const tailGrad = ctx.createLinearGradient(-6, 0, 6, 25);
              tailGrad.addColorStop(0, shadeHex(scarfHex, 14));
              tailGrad.addColorStop(1, shadeHex(scarfHex, -14));
              const traceTail = () => {
                ctx.beginPath();
                ctx.moveTo(-6.0, 0);
                ctx.quadraticCurveTo(-7.2, 12, -7.6, 23);
                ctx.quadraticCurveTo(0, 25.8, 7.6, 23);
                ctx.quadraticCurveTo(7.2, 12, 6.0, 0);
                ctx.closePath();
              };
              ctx.fillStyle = tailGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.88;
              traceTail();
              ctx.fill();
              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
              ctx.restore();
              traceTail();
              ctx.stroke();

              // Cozy rounded knit fringe tassels
              ctx.lineCap = 'round';
              for (const fx of [-5.2, -1.8, 1.8, 5.2]) {
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(fx, 23.8);
                ctx.lineTo(fx, 27.6);
                ctx.stroke();
                ctx.strokeStyle = shadeHex(scarfHex, 16);
                ctx.lineWidth = 1.05;
                ctx.stroke();
              }
              ctx.restore();
            }

            // Main plump wrap-around knit ring hugging exact neck-pinch contour (Anchor 1 cozy café scarf)
            const scarfGrad = ctx.createRadialGradient(
              isFront ? -scarfHW * 0.28 : -scarfHW * 0.35,
              sy - 3,
              3,
              scx,
              sy + 2,
              scarfHW * 1.25
            );
            scarfGrad.addColorStop(0, shadeHex(scarfHex, 20));
            scarfGrad.addColorStop(0.58, scarfHex);
            scarfGrad.addColorStop(1, shadeHex(scarfHex, -22));
            const traceScarfRing = () => {
              ctx.beginPath();
              ctx.moveTo(-scarfHW - 0.5, sy - 5.8);
              ctx.quadraticCurveTo(scx, sy + arcDrop - 8.2, scarfHW + 0.5, sy - 5.8);
              ctx.quadraticCurveTo(scarfHW + 3.4, sy + 1.8, scarfHW - 0.4, sy + 8.4);
              ctx.quadraticCurveTo(scx, sy + arcDrop + 8.2, -scarfHW + 0.4, sy + 8.4);
              ctx.quadraticCurveTo(-scarfHW - 3.4, sy + 1.8, -scarfHW - 0.5, sy - 5.8);
              ctx.closePath();
            };
            ctx.fillStyle = scarfGrad;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.9;
            traceScarfRing();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            // Soft warm sunlit upper highlight + wrap crease fold
            ctx.strokeStyle = 'rgba(255, 250, 240, 0.24)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(-scarfHW * 0.85, sy - 2.6);
            ctx.quadraticCurveTo(scx, sy + arcDrop - 4.4, scarfHW * 0.85, sy - 2.6);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(42, 24, 16, 0.20)';
            ctx.lineWidth = 1.45;
            ctx.beginPath();
            ctx.moveTo(-scarfHW, sy + 1.6);
            ctx.quadraticCurveTo(scx, sy + arcDrop + 0.8, scarfHW, sy + 1.6);
            ctx.stroke();
            ctx.restore();
            traceScarfRing();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.9;
            ctx.stroke();

            // Soft pinched folded knit tuck (replaces awkward floating oval sticker knot)
            if (isFront) {
              const ky = sy + arcDrop * 0.62 + 2.0;
              const knotGrad = ctx.createLinearGradient(tx - 6, ky - 4, tx + 6, ky + 6);
              knotGrad.addColorStop(0, shadeHex(scarfHex, 16));
              knotGrad.addColorStop(1, shadeHex(scarfHex, -16));
              ctx.fillStyle = knotGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.82;
              ctx.beginPath();
              ctx.moveTo(tx - 6.6, ky - 3.6);
              ctx.quadraticCurveTo(tx, ky - 5.2, tx + 6.6, ky - 3.6);
              ctx.quadraticCurveTo(tx + 7.6, ky + 1.2, tx + 5.8, ky + 4.8);
              ctx.quadraticCurveTo(tx, ky + 6.0, tx - 5.8, ky + 4.8);
              ctx.quadraticCurveTo(tx - 7.6, ky + 1.2, tx - 6.6, ky - 3.6);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Soft diagonal wrap crease
              ctx.strokeStyle = 'rgba(42, 24, 16, 0.26)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(tx - 4.4, ky - 1.2);
              ctx.quadraticCurveTo(tx, ky + 1.6, tx + 4.6, ky + 0.8);
              ctx.stroke();
            }
          } else if (wardrobe.scarfOrBagStyle === 'crossbody_satchel') {
            // Continuous 3D curved strap wrapping snugly over the outer shoulder silhouette edge (SE ↔ NE continuous!)
            const startY = m.chestLocalY - 9;
            const endY = m.bottomLocalY - 12;
            const startHW = getCapsuleHalfWidthAtY(m, startY) + 3;
            const endHW = getCapsuleHalfWidthAtY(m, endY) * 0.64;
            const startX = isFront ? -startHW : startHW;
            const endX = isFront ? endHW : -endHW;
            const ctrlX = isFront ? 8.5 : -7.5;
            const ctrlY = (startY + endY) * 0.5 + (isFront ? 7 : -2);

            // Clip leather strap cleanly to the outer capsule edge so it wraps continuously over the shoulder
            ctx.save();
            traceCurvedCapsule(ctx, m);
            ctx.clip();

            // Soft contact shadow under leather strap
            ctx.strokeStyle = 'rgba(34, 20, 14, 0.22)';
            ctx.lineWidth = 9.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(startX, startY + 2);
            ctx.quadraticCurveTo(ctrlX, ctrlY + 2.5, endX, endY + 2);
            ctx.stroke();

            ctx.strokeStyle = inkHex;
            ctx.lineWidth = 7.0;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
            ctx.stroke();
            ctx.strokeStyle = scarfHex;
            ctx.lineWidth = 3.8;
            ctx.stroke();
            ctx.restore();

            traceCurvedCapsule(ctx, m);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Satchel pouch: full flap + saddle stitch + brass clasp in FRONT_34;
            // plain smooth rear leather panel (no front flap or brass button!) tucked near outer hip in BACK_34
            const bagX = isFront ? endX : endX - 2.5;
            ctx.fillStyle = 'rgba(34, 20, 14, 0.24)';
            ctx.beginPath();
            ctx.ellipse(bagX + (isFront ? 1 : -1), endY + 9, isFront ? 13.5 : 12.0, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();

            if (isFront) {
              // Plump rounded leather saddlebag front
              const bagGrad = ctx.createLinearGradient(bagX - 11, endY - 10, bagX + 11, endY + 8);
              bagGrad.addColorStop(0, shadeHex(scarfHex, 14));
              bagGrad.addColorStop(1, shadeHex(scarfHex, -22));
              ctx.fillStyle = bagGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.beginPath();
              ctx.roundRect(bagX - 11.5, endY - 9, 23, 17, [4, 4, 7, 7]);
              ctx.fill();
              ctx.stroke();

              // Rounded curved front flap
              ctx.fillStyle = shadeHex(scarfHex, 12);
              ctx.beginPath();
              ctx.moveTo(bagX - 11.5, endY - 5);
              ctx.quadraticCurveTo(bagX - 11.5, endY - 10, bagX, endY - 10);
              ctx.quadraticCurveTo(bagX + 11.5, endY - 10, bagX + 11.5, endY - 5);
              ctx.lineTo(bagX + 11.5, endY - 1);
              ctx.quadraticCurveTo(bagX, endY + 3, bagX - 11.5, endY - 1);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Delicate cream saddle stitch accent
              ctx.save();
              ctx.setLineDash([1.8, 2]);
              ctx.strokeStyle = 'rgba(255, 240, 214, 0.42)';
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(bagX - 9, endY - 1.5);
              ctx.quadraticCurveTo(bagX, endY + 1.5, bagX + 9, endY - 1.5);
              ctx.stroke();
              ctx.restore();

              // Brass clasp button with tiny sheen
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E8BA67';
              ctx.beginPath();
              ctx.arc(bagX, endY - 0.5, 2.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = 1.1;
              ctx.stroke();
            } else {
              // Rear of saddlebag peeking cleanly around outer hip: flat plain back leather + subtle side welt & strap ring
              const backGrad = ctx.createLinearGradient(bagX - 10, endY - 9, bagX + 10, endY + 8);
              backGrad.addColorStop(0, shadeHex(scarfHex, -22));
              backGrad.addColorStop(0.55, shadeHex(scarfHex, -4));
              backGrad.addColorStop(1, shadeHex(scarfHex, -18));
              ctx.fillStyle = backGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.beginPath();
              ctx.roundRect(bagX - 10.5, endY - 8.5, 21, 16.5, [4, 4, 6.5, 6.5]);
              ctx.fill();
              ctx.stroke();

              // Subtle stitched rear slip-pocket seam (clearly distinct from the front flap & clasp!)
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.34)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(bagX - 8.5, endY - 2.5);
              ctx.lineTo(bagX + 8.5, endY - 2.5);
              ctx.stroke();

              // Side brass D-ring anchor connecting rear strap to the pouch edge
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#C2C8CE' : '#D9AB5B';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(bagX + 7.5, endY - 7.8, 2.6, Math.PI, 0, false);
              ctx.stroke();
            }
          }

          if (waistBeltStyle !== 'none') {
            drawWaistBelt({
              ctx,
              style: waistBeltStyle,
              m,
              colorHex: waistBeltHex,
              inkHex,
              inkW,
              isFront,
              finish,
              h: extHelpers,
            });
          }
          if (neckwearStyle !== 'none') {
            drawNeckwear({
              ctx,
              style: neckwearStyle,
              m,
              colorHex: neckwearHex,
              inkHex,
              inkW,
              isFront,
              finish,
              h: extHelpers,
            });
          }

          ctx.restore();
        });
        break;
      }

      case 'L08': {
        if (!isFront) break;
        const facialHairStyle = wardrobe.facialHairStyle ?? 'none';
        const faceDetailStyle = wardrobe.faceDetailStyle ?? 'none';
        if (
          wardrobe.faceStyle === 'none' &&
          wardrobe.eyewearStyle === 'none' &&
          facialHairStyle === 'none' &&
          faceDetailStyle === 'none'
        ) {
          break;
        }
        withLayerOpacity('L08', () => {
          const l = frame.layers.L08;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);

          // Body-shape-adaptive wide-set 3/4 eye spacing (harmonizes across chibi, toddler, broad & slim builds)
          const eyeSpread = clamp(
            bodyAdapt.eyeSpread / Math.max(0.75, proportions.headScale),
            10.2,
            15.2
          );
          const leftEyeX = -eyeSpread * 0.94;
          const rightEyeX = eyeSpread * 0.92;

          if (wardrobe.faceStyle !== 'none') {
            if (frame.expression.liveFaceEnabled) {
              drawExpressiveFace(ctx, frame.expression, leftEyeX, rightEyeX, inkHex, finish, {
                browSafeMinY: bodyAdapt.browSafeMinY,
                outlineScale: clamp(inkW / 2.15, 0.88, 1.18),
              });
            } else {
            // Soft airbrushed rosy-peach cheek blush matching Anchor 2
            for (const bx of [leftEyeX - 3.6, rightEyeX + 3.4]) {
              const blushGrad = ctx.createRadialGradient(bx, 5.4, 0.5, bx, 5.4, 7.0);
              if (finish === 'GREYSCALE_STUDY') {
                blushGrad.addColorStop(0, 'rgba(122, 132, 140, 0.40)');
                blushGrad.addColorStop(1, 'rgba(122, 132, 140, 0)');
              } else {
                blushGrad.addColorStop(0, 'rgba(238, 140, 128, 0.58)');
                blushGrad.addColorStop(0.58, 'rgba(238, 148, 136, 0.26)');
                blushGrad.addColorStop(1, 'rgba(238, 148, 136, 0)');
              }
              ctx.fillStyle = blushGrad;
              ctx.beginPath();
              ctx.ellipse(bx, 5.4, 7.0, 4.3, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = inkHex;
            ctx.strokeStyle = inkHex;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (
              drawExtendedFace(ctx, wardrobe.faceStyle, leftEyeX, rightEyeX, inkHex, finish) ||
              drawAtelierFace(ctx, wardrobe.faceStyle, leftEyeX, rightEyeX, inkHex, finish)
            ) {
              // Handled by extended/atelier expression renderer
            } else if (wardrobe.faceStyle === 'happy_beam') {
              ctx.lineWidth = 2.25;
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, 0.5, 4.0, Math.PI * 1.12, Math.PI * 1.88);
                ctx.stroke();
              }
              // Happy open smile
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707880' : '#C8604A';
              ctx.beginPath();
              ctx.arc(0.8, 4.8, 4.2, 0, Math.PI);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (wardrobe.faceStyle === 'sleepy_rest') {
              ctx.lineWidth = 2.15;
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.4, 4.0, Math.PI * 0.15, Math.PI * 0.85);
                ctx.stroke();
              }
              ctx.lineWidth = 1.9;
              ctx.beginPath();
              ctx.moveTo(-2.4, 5.6);
              ctx.quadraticCurveTo(0.8, 7.8, 4.0, 5.6);
              ctx.stroke();
            } else if (wardrobe.faceStyle === 'calm_focus') {
              // Serene oval bead eyes with gentle upper lid
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.ellipse(ex, 0.0, 3.0, 3.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFDF7';
                ctx.beginPath();
                ctx.arc(ex - 0.9, -1.3, 1.05, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = inkHex;
                ctx.lineWidth = 1.75;
                ctx.beginPath();
                ctx.moveTo(ex - 3.5, -2.5);
                ctx.lineTo(ex + 3.5, -2.2);
                ctx.stroke();
              }
              ctx.lineWidth = 1.9;
              ctx.beginPath();
              ctx.moveTo(-2.6, 5.8);
              ctx.quadraticCurveTo(1.0, 7.2, 4.4, 5.6);
              ctx.stroke();
            } else {
              // cozy_smile: glossy warm-espresso bead eyes + soft lower sheen + single crisp catchlight (Anchor 2!)
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.ellipse(ex, -0.3, 3.15, 3.9, 0, 0, Math.PI * 2);
                ctx.fill();
                if (finish !== 'GREYSCALE_STUDY') {
                  ctx.fillStyle = 'rgba(138, 88, 62, 0.42)';
                  ctx.beginPath();
                  ctx.ellipse(ex, 1.3, 1.9, 1.2, 0, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.fillStyle = '#FFFDF7';
                ctx.beginPath();
                ctx.arc(ex - 1.05, -1.8, 1.18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = inkHex;
              }
              ctx.lineWidth = 1.95;
              ctx.beginPath();
              ctx.moveTo(-3.6, 4.8);
              ctx.quadraticCurveTo(0.8, 9.0, 5.2, 4.8);
              ctx.stroke();
            }
            }
          }

          // Face Details (freckles, dimples, laugh lines, stickers)
          if (faceDetailStyle !== 'none') {
            drawFaceDetail({
              ctx,
              style: faceDetailStyle,
              colorHex: faceDetailHex,
              inkHex,
              inkW,
              leftEyeX,
              rightEyeX,
              finish,
              h: extHelpers,
            });
          }

          // Facial Hair (mustaches, stubble, beards)
          if (facialHairStyle !== 'none') {
            drawFacialHair({
              ctx,
              style: facialHairStyle,
              colorHex: facialHairHex,
              inkHex,
              inkW,
              leftEyeX,
              rightEyeX,
              finish,
              h: extHelpers,
            });
          }

          // Eyewear sub-slot inside L08
          if (wardrobe.eyewearStyle !== 'none') {
            ctx.strokeStyle = eyeHex;
            ctx.lineWidth = 1.9;
            if (
              drawExtendedEyewear(ctx, wardrobe.eyewearStyle, leftEyeX, rightEyeX, eyeHex) ||
              drawAtelierEyewear(ctx, wardrobe.eyewearStyle, leftEyeX, rightEyeX, eyeHex) ||
              drawAllAgesEyewear(ctx, wardrobe.eyewearStyle, leftEyeX, rightEyeX, eyeHex, finish, extHelpers)
            ) {
              // Handled by extended/atelier/all-ages eyewear renderer
            } else if (wardrobe.eyewearStyle === 'round_glasses' || wardrobe.eyewearStyle === 'tea_shades') {
              ctx.fillStyle =
                wardrobe.eyewearStyle === 'tea_shades'
                  ? 'rgba(130, 88, 54, 0.36)'
                  : 'rgba(255, 252, 245, 0.24)';
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.5, 8.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Diagonal glass sheen bar
                ctx.save();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(ex - 4.2, -1.6);
                ctx.lineTo(ex - 1.4, -4.8);
                ctx.stroke();
                ctx.restore();
              }
              // Bridge + temple arms + brass hinge rivets
              ctx.beginPath();
              ctx.moveTo(leftEyeX + 8.2, -0.8);
              ctx.quadraticCurveTo(1, -3, rightEyeX - 8.2, -0.8);
              ctx.moveTo(leftEyeX - 8.2, -0.8);
              ctx.lineTo(leftEyeX - 15.8, -0.2);
              ctx.moveTo(rightEyeX + 8.2, -0.8);
              ctx.lineTo(rightEyeX + 14.8, -0.2);
              ctx.stroke();
              ctx.fillStyle = '#E5BC6E';
              ctx.beginPath();
              ctx.arc(leftEyeX - 8.1, -0.8, 1.0, 0, Math.PI * 2);
              ctx.arc(rightEyeX + 8.1, -0.8, 1.0, 0, Math.PI * 2);
              ctx.fill();
            } else if (wardrobe.eyewearStyle === 'half_rim') {
              // Faint glass fill + crisp upper brow rim + snug side temple wrap arms
              ctx.fillStyle = 'rgba(255, 252, 245, 0.16)';
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.2, 8.2, Math.PI * 1.04, Math.PI * 1.96);
                ctx.fill();
                ctx.stroke();
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(ex, -0.2, 8.2, Math.PI * 1.08, Math.PI * 1.92);
                ctx.stroke();
                ctx.lineWidth = 1.9;
              }
              // Bridge
              ctx.beginPath();
              ctx.moveTo(leftEyeX + 7.5, -1.5);
              ctx.quadraticCurveTo(0.8, -3.4, rightEyeX - 7.5, -1.5);
              ctx.stroke();
              // Snug temple arms curving gently toward cheek edges
              ctx.lineWidth = 1.65;
              ctx.beginPath();
              ctx.moveTo(leftEyeX - 8.0, -1.2);
              ctx.quadraticCurveTo(leftEyeX - 13.5, -2.0, leftEyeX - 17.5, -0.2);
              ctx.moveTo(rightEyeX + 8.0, -1.2);
              ctx.quadraticCurveTo(rightEyeX + 12.8, -2.0, rightEyeX + 16.0, -0.3);
              ctx.stroke();
              // Subtle lens top gloss
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
              ctx.lineWidth = 1.1;
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.2, 5.4, Math.PI * 1.2, Math.PI * 1.55);
                ctx.stroke();
              }
            }
          }

          ctx.restore();
        });
        break;
      }

      case 'L09': {
        const hairSideStyle = wardrobe.hairSideStyle ?? 'none';
        const hairExtensionStyle = wardrobe.hairExtensionStyle ?? 'none';
        if (
          !isFront ||
          (wardrobe.hairFrontStyle === 'none' &&
            hairSideStyle === 'none' &&
            hairExtensionStyle === 'none')
        ) {
          break;
        }
        withLayerOpacity('L09', () => {
          const hasHat = hairRig.hasHat;
          const parallaxX = frame.faceParallaxX * 0.45;
          const parallaxY = frame.faceParallaxY * 0.25;

          ctx.save();
          // Unified skull frame shared identically across L03, L09, and L10
          applyHairSkullFrame(ctx, hairRig);

          // Continuous curved hairline scalp cap uniting bangs, temples, and back hair
          drawUnifiedScalpBridge(ctx, hairRig, hairHex, inkHex, inkW, shadeHex);

          // 1. Top extensions (anchored via hairRig extRoot & hat-interaction solver)
          if (hairExtensionStyle !== 'none') {
            ctx.save();
            applyCrownAnchoredHairShear(
              ctx,
              hairRig.anchors.extRootY + 6,
              hairRig.motion.extShear,
              hairRig.motion.extBounceY
            );
            drawHairExtensions({
              ctx,
              style: hairExtensionStyle,
              m,
              hairHex,
              accentHex: hairAccessoryHex,
              inkHex,
              inkW,
              isFront: true,
              hasHat,
              parallaxX,
              parallaxY,
              finish,
              h: extHelpers,
              hairRig,
            });
            ctx.restore();
          }

          // 2. Side locks rooted into temple sockets with coupled follow-through sway
          if (hairSideStyle !== 'none') {
            ctx.save();
            applyCrownAnchoredHairShear(
              ctx,
              hairRig.anchors.templeY + 2,
              hairRig.motion.sideShear,
              hairRig.motion.sideBounceY
            );
            drawHairSideLocks({
              ctx,
              style: hairSideStyle,
              m,
              hairHex,
              accentHex: hairAccessoryHex,
              inkHex,
              inkW,
              isFront: true,
              hasHat,
              parallaxX,
              parallaxY,
              finish,
              h: extHelpers,
              hairRig,
            });
            ctx.restore();
          }

          if (wardrobe.hairFrontStyle === 'none') {
            drawHatRimContactShadow(ctx, hairRig);
            ctx.restore();
            return;
          }

          // Forehead-anchored tip drift on front bangs (damped automatically under full-crown hats)
          ctx.save();
          applyCrownAnchoredHairShear(
            ctx,
            hairRig.anchors.scalpTopY + 8,
            hairRig.motion.bangShear,
            hairRig.motion.bangBounceY
          );

          const hairFrontArgs = {
            ctx,
            style: wardrobe.hairFrontStyle,
            m,
            hairHex,
            inkHex,
            inkW,
            hasHat,
            parallaxX,
            parallaxY,
            finish,
            h: extHelpers,
          };
          if (
            drawExtendedHairFront(hairFrontArgs) ||
            drawAtelierHairFront(hairFrontArgs) ||
            drawAllAgesHairFront(hairFrontArgs)
          ) {
            ctx.restore();
            drawHatRimContactShadow(ctx, hairRig);
            ctx.restore();
            return;
          }

          const topY = hairRig.anchors.scalpTopY;
          // Lifted cleanly above expressive brows across every body proportion & hat fit
          const edgeY = hairRig.anchors.browEdgeY;
          const domeW =
            getCapsuleHalfWidthAtY(m, edgeY + 2) +
            (hasHat ? 1.8 : 3.2) +
            hairRig.hatFit.hairWidthDelta * 0.4;
          const partShiftX = hairRig.anchors.partX;

          // Trace top edge cleanly along spherical dome with organic tapered cheek-framing locks
          const traceBangs = () => {
            ctx.beginPath();
            if (wardrobe.hairFrontStyle === 'tuft_curl') {
              const cyOff = hasHat ? 7.0 : -2.5;
              const tx = 5.5 + parallaxX * 0.8;
              ctx.moveTo(-11 + tx, topY + 20 + cyOff);
              ctx.quadraticCurveTo(-5.5 + tx, topY + 3 + cyOff, 6.5 + tx, topY + 6.5 + cyOff);
              ctx.quadraticCurveTo(16.5 + tx, topY + 10.5 + cyOff, 11.5 + tx, topY + 21 + cyOff);
              ctx.quadraticCurveTo(5 + tx, topY + 17.5 + cyOff, -0.5 + tx, topY + 23.5 + cyOff);
              ctx.quadraticCurveTo(-7.5 + tx, topY + 22.5 + cyOff, -11 + tx, topY + 20 + cyOff);
            } else {
              // Start at left cheek-framing lock hugging outside the left eye
              ctx.moveTo(-domeW - 0.6, edgeY + 14.2);
              ctx.bezierCurveTo(-domeW - 1.2, topY + 15, -m.topHalfW * 0.72, topY, 0, topY);
              ctx.bezierCurveTo(m.topHalfW * 0.72, topY, domeW + 1.2, topY + 15, domeW + 0.6, edgeY + 14.2);

              if (wardrobe.hairFrontStyle === 'swoop_bangs') {
                ctx.quadraticCurveTo(domeW * 0.80, edgeY + 6.6, domeW * 0.70, edgeY + 0.8);
                ctx.quadraticCurveTo(domeW * 0.44, edgeY + 5.2, partShiftX + 6.5, edgeY + 2.4);
                ctx.quadraticCurveTo(partShiftX + 1.0, edgeY - 3.8, partShiftX - 3.5, edgeY + 2.6);
                ctx.quadraticCurveTo(-domeW * 0.34, edgeY + 4.4, -domeW * 0.62, edgeY + 0.3);
                ctx.quadraticCurveTo(-domeW * 0.78, edgeY + 6.2, -domeW - 0.6, edgeY + 14.2);
              } else if (wardrobe.hairFrontStyle === 'parted_fringe') {
                // Soft face-framing side-swept curtain bangs tapering gently past outer temples
                const p = partShiftX;
                ctx.quadraticCurveTo(domeW * 0.96, edgeY + 12.8, domeW * 0.80, edgeY + 5.8);
                ctx.quadraticCurveTo(domeW * 0.62, edgeY + 1.6, domeW * 0.42, edgeY + 1.2);
                ctx.quadraticCurveTo(p + 8.5, edgeY - 1.8, p, edgeY - 6.0);
                ctx.quadraticCurveTo(p - 8.5, edgeY - 1.8, -domeW * 0.42, edgeY + 1.4);
                ctx.quadraticCurveTo(-domeW * 0.62, edgeY + 1.8, -domeW * 0.80, edgeY + 6.2);
                ctx.quadraticCurveTo(-domeW * 0.96, edgeY + 13.0, -domeW - 0.6, edgeY + 14.2);
              } else {
                // neat_bangs: airy sculpted multi-lock fringe clearing the eyes with cheek wisps
                ctx.quadraticCurveTo(domeW * 0.80, edgeY + 7.5, domeW * 0.70, edgeY + 0.6);
                ctx.quadraticCurveTo(domeW * 0.50, edgeY + 4.2, domeW * 0.28, edgeY + 0.2);
                ctx.quadraticCurveTo(partShiftX + 1.0, edgeY + 4.4, -domeW * 0.14, edgeY - 0.8);
                ctx.quadraticCurveTo(-domeW * 0.38, edgeY + 4.2, -domeW * 0.64, edgeY + 0.4);
                ctx.quadraticCurveTo(-domeW * 0.82, edgeY + 7.5, -domeW - 0.6, edgeY + 14.5);
              }
            }
            ctx.closePath();
          };

          // Soft ambient drop shadow cast by bangs onto the forehead/face wool
          ctx.save();
          ctx.translate(0, 3.2);
          ctx.fillStyle = 'rgba(64, 38, 26, 0.14)';
          traceBangs();
          ctx.fill();
          ctx.restore();

          const grad = ctx.createLinearGradient(0, topY, 0, edgeY + 10);
          grad.addColorStop(0, shadeHex(hairHex, 18));
          grad.addColorStop(0.65, hairHex);
          grad.addColorStop(1, shadeHex(hairHex, -16));
          ctx.fillStyle = grad;
          traceBangs();
          ctx.fill();

          ctx.save();
          ctx.clip();
          applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
          if (wardrobe.hairFrontStyle === 'tuft_curl') {
            // Glossy curl swirl highlight on tuft_curl
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.38)';
            ctx.lineWidth = 2.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(7.0 + parallaxX * 0.8, topY + 15 + (hasHat ? 7.5 : -2.0), 5.6, Math.PI * 1.1, Math.PI * 1.85);
            ctx.stroke();
          } else {
            drawFrontHairDetail(ctx, {
              hairHex,
              topY,
              edgeY,
              domeW,
              partX: partShiftX,
              hasHat,
              lockFracs:
                wardrobe.hairFrontStyle === 'parted_fringe'
                  ? [-0.72, -0.38, 0.42, 0.72]
                  : wardrobe.hairFrontStyle === 'swoop_bangs'
                    ? [-0.62, -0.24, 0.14, 0.5]
                    : [-0.68, -0.36, -0.02, 0.3, 0.62],
              shadeHex,
            });
          }
          ctx.restore();

          traceBangs();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW * 0.92;
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.restore();
          // Soft contact shadow tucked directly beneath curved hat brim
          drawHatRimContactShadow(ctx, hairRig);
          ctx.restore();
        });
        break;
      }

      case 'L10': {
        const hairExtensionStyle = wardrobe.hairExtensionStyle ?? 'none';
        const hairAccessoryStyle = wardrobe.hairAccessoryStyle ?? 'none';
        const hasHat = hairRig.hasHat;
        if (!hasHat && hairAccessoryStyle === 'none' && (isFront || hairExtensionStyle === 'none')) {
          break;
        }
        withLayerOpacity('L10', () => {
          const parallaxX = isFront ? frame.faceParallaxX * 0.45 : 0;
          const parallaxY = isFront ? frame.faceParallaxY * 0.25 : 0;

          // In NE/NW rear views, render crown hair extensions locked to the unified skull frame (zero orbiting!)
          if (!isFront && hairExtensionStyle !== 'none') {
            ctx.save();
            applyHairSkullFrame(ctx, hairRig);
            applyCrownAnchoredHairShear(
              ctx,
              hairRig.anchors.extRootY + 6,
              hairRig.motion.extShear * 0.9,
              hairRig.motion.extBounceY
            );
            drawHairExtensions({
              ctx,
              style: hairExtensionStyle,
              m,
              hairHex,
              accentHex: hairAccessoryHex,
              inkHex,
              inkW,
              isFront: false,
              hasHat,
              parallaxX: 0,
              parallaxY: 0,
              finish,
              h: extHelpers,
              hairRig,
            });
            ctx.restore();
          }

          if (hasHat) {
            const crown = frame.nodes.crownAnchor;
            ctx.save();
            // Lift hat gently over voluminous hair (crownAnchor already includes crownLagY & crownLagRad)
            ctx.translate(crown.x, crown.y + 8 + hairRig.hatFit.hatLiftY);
            ctx.rotate(crown.rotation - frame.waddleRollRad * 0.04);
            ctx.scale(crown.scaleX, crown.scaleY);

            const headwearArgs = {
              ctx,
              style: wardrobe.hatStyle,
              m,
              hatHex,
              hatPattern: wardrobe.hatPattern,
              inkHex,
              inkW,
              isFront,
              finish,
              h: extHelpers,
            };
            if (
              drawExtendedHeadwear(headwearArgs) ||
              drawAtelierHeadwear(headwearArgs) ||
              drawAllAgesHeadwear(headwearArgs)
            ) {
              ctx.restore();
              if (hairAccessoryStyle !== 'none') {
                ctx.save();
                applyHairSkullFrame(ctx, hairRig);
                drawHairAccessories({
                  ctx,
                  style: hairAccessoryStyle,
                  m,
                  accessoryHex: hairAccessoryHex,
                  inkHex,
                  inkW,
                  isFront,
                  hasHat,
                  parallaxX,
                  parallaxY,
                  finish,
                  h: extHelpers,
                  hairRig,
                });
                ctx.restore();
              }
              return;
            }

          // Fit hat snugly to exact head dome width at brow height
          // Direction-aware 3/4 rim: curves DOWN over brow in front (SE/SW), UP across nape in rear (NE/NW)!
          const browW = getCapsuleHalfWidthAtY(m, m.crownLocalY + 20) + 2.8;
          const w = browW * 1.01;
          const cuffDrop = isFront ? 11.5 : -3.5;
          const crownBiasX = isFront ? 5.5 : -10.5;

          const grad = ctx.createRadialGradient(isFront ? 10 : -11, -14, 4, isFront ? 0 : -4, -4, w * 1.25);
          grad.addColorStop(0, shadeHex(hatHex, 20));
          grad.addColorStop(0.62, hatHex);
          grad.addColorStop(1, shadeHex(hatHex, -24));
          ctx.fillStyle = grad;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';

          // Soft ambient contact shadow cast onto forehead / hair right under every hat (except beret, tilted below)
          if (wardrobe.hatStyle !== 'cozy_beret') {
            ctx.fillStyle = 'rgba(36, 20, 14, 0.20)';
            ctx.beginPath();
            ctx.moveTo(-w * 0.94, 7);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 9.5, w * 0.94, 7);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 3.5, -w * 0.94, 7);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = grad;

          if (wardrobe.hatStyle === 'pom_beanie') {
            // Fluffy yarn pom-pom with top-left sunlit highlight & soft yarn texture (Anchor 1 guests/barista)
            const px = isFront ? -3.6 : -6.4;
            const py = -31.8;
            ctx.save();
            ctx.translate(px, py);
            const pomGrad = ctx.createRadialGradient(-3.2, -3.5, 1.5, 0, 0, 12.8);
            pomGrad.addColorStop(0, shadeHex(hatHex, 26));
            pomGrad.addColorStop(0.62, hatHex);
            pomGrad.addColorStop(1, shadeHex(hatHex, -20));
            ctx.fillStyle = pomGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
            // Soft fluffy yarn highlight arcs inside pom-pom
            ctx.strokeStyle = 'rgba(255, 250, 240, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, 7.8, Math.PI * 1.08, Math.PI * 1.62);
            ctx.stroke();
            ctx.restore();
            ctx.beginPath();
            ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();
            ctx.restore();

            // Snug plush ribbed knit dome hugging the round head contour
            const domeGrad = ctx.createRadialGradient(-w * 0.32, -16, 4, 0, -4, w * 1.28);
            domeGrad.addColorStop(0, shadeHex(hatHex, 22));
            domeGrad.addColorStop(0.56, hatHex);
            domeGrad.addColorStop(1, shadeHex(hatHex, -24));
            const traceDome = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.97, 5.5);
              ctx.bezierCurveTo(-w * 0.95, -30.5, w * 0.95, -30.5, w * 0.97, 5.5);
              ctx.quadraticCurveTo(crownBiasX * 0.9, cuffDrop + 2, -w * 0.97, 5.5);
              ctx.closePath();
            };
            ctx.fillStyle = domeGrad;
            traceDome();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Soft curved sphere-hugging knit ribs converging cleanly toward the pom-pom
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
            ctx.lineWidth = 1.45;
            ctx.lineCap = 'round';
            for (const f of [-0.66, -0.34, 0.0, 0.34, 0.66]) {
              ctx.beginPath();
              ctx.moveTo(px + f * w * 0.22, -23.5);
              ctx.quadraticCurveTo(crownBiasX * 0.72 + f * w * 0.94, -8, crownBiasX * 0.68 + f * w * 0.88, cuffDrop + 3);
              ctx.stroke();
            }
            // Warm studio rim light hugging upper-left crown curve
            ctx.strokeStyle = 'rgba(255, 250, 240, 0.34)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(-4, -1, w * 0.68, -Math.PI * 0.82, -Math.PI * 0.36);
            ctx.stroke();
            ctx.restore();
            traceDome();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Thick snug curved folded ribbed cuff wrapping around brow (down in SE) / nape (up in NE)
            const cuffGrad = ctx.createRadialGradient(-w * 0.28, 3, 4, crownBiasX * 0.3, 6, w * 1.15);
            cuffGrad.addColorStop(0, shadeHex(hatHex, 18));
            cuffGrad.addColorStop(0.62, hatHex);
            cuffGrad.addColorStop(1, shadeHex(hatHex, -18));
            const cuffTopY = isFront ? 0.2 : 3.2;
            const cuffBotY = isFront ? 12.2 : 13.4;
            const traceCuff = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 1.04, cuffTopY);
              ctx.quadraticCurveTo(crownBiasX, cuffDrop - 6.2, w * 1.04, cuffTopY);
              ctx.quadraticCurveTo(w * 1.08, (cuffTopY + cuffBotY) * 0.5, w * 0.97, cuffBotY);
              ctx.quadraticCurveTo(crownBiasX, cuffDrop + 6.8, -w * 0.97, cuffBotY);
              ctx.quadraticCurveTo(-w * 1.08, (cuffTopY + cuffBotY) * 0.5, -w * 1.04, cuffTopY);
              ctx.closePath();
            };
            ctx.fillStyle = cuffGrad;
            traceCuff();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.19)';
            ctx.lineWidth = 1.25;
            for (const f of [-0.74, -0.46, -0.18, 0.10, 0.38, 0.68]) {
              const rx = crownBiasX * 0.48 + f * w * (f > 0 && !isFront ? 0.80 : 1.0);
              ctx.beginPath();
              ctx.moveTo(rx, -6);
              ctx.lineTo(rx * 0.96, 17);
              ctx.stroke();
            }
            ctx.restore();
            traceCuff();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();
          } else if (wardrobe.hatStyle === 'newsboy_cap') {
            // In NE rear view, draw the forward-pointing visor bill peeking cleanly past the RIGHT (+X) edge along the arrow!
            if (!isFront) {
              ctx.fillStyle = shadeHex(hatHex, -18);
              ctx.beginPath();
              ctx.moveTo(w * 0.68, 6.2);
              ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.2);
              ctx.quadraticCurveTo(w * 1.0, -0.6, w * 0.68, 2.0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
            }

            // Snug puffy 6-panel newsboy dome with off-center crown button
            const traceNewsboy = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.99, 6);
              ctx.bezierCurveTo(-w * 1.12, -23, w * 1.12, -23, w * 0.99, 6);
              ctx.quadraticCurveTo(crownBiasX * 0.9, cuffDrop + 2.5, -w * 0.99, 6);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceNewsboy();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Radiating stitched panel seams converging toward the yaw-shifted crown button
            const btnX = crownBiasX * 0.72;
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
            ctx.lineWidth = 1.3;
            for (const f of [-0.62, -0.24, 0.24, 0.62]) {
              ctx.beginPath();
              ctx.moveTo(btnX, -16);
              ctx.quadraticCurveTo(btnX + f * w * 0.9, -9, btnX + f * w * 0.95, cuffDrop + 3);
              ctx.stroke();
            }
            ctx.restore();
            traceNewsboy();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Snug yaw-shifted crown button
            ctx.beginPath();
            ctx.arc(crownBiasX * 0.72, -15.5, 3.3, 0, Math.PI * 2);
            ctx.fillStyle = shadeHex(hatHex, -18);
            ctx.fill();
            ctx.stroke();

            if (isFront) {
              // Curved arched 3/4 visor bill projecting cleanly forward-right along the SE arrow!
              ctx.fillStyle = shadeHex(hatHex, -12);
              ctx.beginPath();
              ctx.moveTo(-w * 0.42 + crownBiasX * 0.4, 7.2);
              ctx.quadraticCurveTo(w * 0.35 + crownBiasX * 0.5, cuffDrop + 12.2, w * 1.12, 8.2);
              ctx.quadraticCurveTo(w * 0.52 + crownBiasX * 0.4, cuffDrop + 1.5, -w * 0.42 + crownBiasX * 0.4, 7.2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Visor edge topstitch
              ctx.save();
              ctx.setLineDash([2, 2]);
              ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(-w * 0.24 + crownBiasX * 0.4, 8.2);
              ctx.quadraticCurveTo(w * 0.36 + crownBiasX * 0.5, cuffDrop + 9.4, w * 1.0, 8.0);
              ctx.stroke();
              ctx.restore();
            } else {
              // Rear adjustment strap & brass snap centered on the camera-facing back (-X)
              const sx = crownBiasX * 0.9;
              ctx.fillStyle = shadeHex(hatHex, -16);
              ctx.beginPath();
              ctx.roundRect(sx - 12, -0.5, 24, 5.5, 2.8);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E3B261';
              ctx.beginPath();
              ctx.arc(sx, 2.2, 1.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'rgba(255, 255, 244, 0.72)';
              ctx.beginPath();
              ctx.arc(sx - 0.6, 1.6, 0.65, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (wardrobe.hatStyle === 'cozy_beret') {
            // Soft sculptural tilted beret draping naturally around the spherical head dome
            ctx.save();
            ctx.translate(isFront ? -1.5 : -2.5, 2.2);
            ctx.rotate(isFront ? -0.11 : 0.08);
            // Tilted contact shadow hugging right under the beret band
            ctx.fillStyle = 'rgba(36, 20, 14, 0.20)';
            ctx.beginPath();
            ctx.moveTo(-w * 0.94, 6.2);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 6.8, w * 0.94, 6.2);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 1.8, -w * 0.94, 6.2);
            ctx.closePath();
            ctx.fill();

            // Soft tucked inner rim band gripping the head dome
            ctx.fillStyle = shadeHex(hatHex, -20);
            ctx.beginPath();
            ctx.moveTo(-w * 0.94, 5.5);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 0.2, w * 0.94, 5.5);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 4.4, -w * 0.94, 5.5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Plush asymmetric draped crown hugging rounder upper skull
            const puffBias = isFront ? -6 : -10.5;
            const traceBeret = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.99, 5.2);
              ctx.bezierCurveTo(-w * 1.24 + puffBias * 0.3, -12, -w * 0.62 + puffBias * 0.35, -20.5, puffBias * 0.55, -19);
              ctx.bezierCurveTo(w * 0.62, -18, w * 1.12, -9.5, w * 1.01, 5.2);
              ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop + 1.8, -w * 0.99, 5.2);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceBeret();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(puffBias * 0.55, -3, w * 0.68, -Math.PI * 0.76, -Math.PI * 0.36);
            ctx.stroke();
            ctx.restore();
            traceBeret();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Cute curved felted beret stem leaning away from the facing arrow
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 1.05;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(puffBias * 0.58, -17.5);
            ctx.quadraticCurveTo(puffBias * 0.58 - 2.0, -22, puffBias * 0.58 - 4.0, -23.5);
            ctx.stroke();
            ctx.restore();
          } else if (wardrobe.hatStyle === 'barista_visor') {
            // In NE rear view, draw the forward-pointing barista brim peeking cleanly out past the RIGHT (+X) edge!
            if (!isFront) {
              ctx.fillStyle = shadeHex(hatHex, -18);
              ctx.beginPath();
              ctx.moveTo(w * 0.68, 6.6);
              ctx.quadraticCurveTo(w * 1.34, 4.0, w * 1.26, -2.8);
              ctx.quadraticCurveTo(w * 1.02, -0.4, w * 0.68, 2.2);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
            }

            // Snug rounded café cap hugging head curve
            const traceVisorCap = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.97, 6);
              ctx.bezierCurveTo(-w * 0.96, -21, w * 0.96, -21, w * 0.97, 6);
              ctx.quadraticCurveTo(crownBiasX * 0.9, cuffDrop + 1.5, -w * 0.97, 6);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceVisorCap();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Subtle curved cap panel stitch
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.2)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-w * 0.9, 1);
            ctx.quadraticCurveTo(crownBiasX * 0.85, cuffDrop - 4, w * 0.9, 1);
            ctx.stroke();
            ctx.restore();
            traceVisorCap();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Subtle stitched cuff rim band (curves down over brow in SE, up across nape in NE)
            ctx.fillStyle = shadeHex(hatHex, -12);
            ctx.beginPath();
            ctx.moveTo(-w * 0.98, isFront ? 2.5 : 4.0);
            ctx.quadraticCurveTo(crownBiasX * 0.9, cuffDrop - 2.5, w * 0.98, isFront ? 2.5 : 4.0);
            ctx.lineTo(w * 0.96, isFront ? 7.0 : 8.5);
            ctx.quadraticCurveTo(crownBiasX * 0.9, cuffDrop + 2.5, -w * 0.96, isFront ? 7.0 : 8.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            if (isFront) {
              // Curved arched barista brim projecting forward-right along the SE arrow!
              ctx.fillStyle = shadeHex(hatHex, -16);
              ctx.beginPath();
              ctx.moveTo(-w * 0.36 + crownBiasX * 0.35, 6.8);
              ctx.quadraticCurveTo(w * 0.38 + crownBiasX * 0.5, cuffDrop + 12.2, w * 1.14, 7.6);
              ctx.quadraticCurveTo(w * 0.54 + crownBiasX * 0.4, cuffDrop + 1.5, -w * 0.36 + crownBiasX * 0.35, 6.8);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              // Tidy rear stitched adjustment band centered on camera-facing back (-X)
              const sx = crownBiasX * 0.9;
              ctx.fillStyle = shadeHex(hatHex, -20);
              ctx.beginPath();
              ctx.roundRect(sx - 13, 0.2, 26, 4.5, 2.2);
              ctx.fill();
              ctx.stroke();
            }
          }

            ctx.restore();
          }
          if (hairAccessoryStyle !== 'none') {
            ctx.save();
            applyHairSkullFrame(ctx, hairRig);
            drawHairAccessories({
              ctx,
              style: hairAccessoryStyle,
              m,
              accessoryHex: hairAccessoryHex,
              inkHex,
              inkW,
              isFront,
              hasHat,
              parallaxX,
              parallaxY,
              finish,
              h: extHelpers,
              hairRig,
            });
            ctx.restore();
          }
        });
        break;
      }

      case 'L11': {
        withLayerOpacity('L11', () => {
          const l = frame.layers.L11;
          drawNubArm(
            ctx,
            l.x,
            l.y,
            l.rotation,
            m.upperArmLength,
            m.forearmLength,
            armBaseFill,
            armPattern,
            inkHex,
            inkW,
            finish,
            patterns,
            false,
            wardrobe.garmentStyle !== 'none' ? woolHex : undefined,
            frame.nearElbowBendRad,
            wristwearCfg ? { ...wristwearCfg, h: extHelpers } : undefined,
            isFront,
            false,
            isSeamlessUnclad
          );
        });
        break;
      }

      case 'L12': {
        if (wardrobe.mainPropStyle === 'none') break;
        withLayerOpacity('L12', () => {
          const l = frame.layers.L12;
          drawHeldProp(
            ctx,
            wardrobe.mainPropStyle,
            l.x,
            l.y,
            l.rotation,
            inkHex,
            inkW,
            finish,
            {
              isOffHand: false,
              isFront,
              handColorHex: woolHex,
              propAutoLevel: physics.propAutoLevel,
            }
          );
        });
        break;
      }
    }
  };

  for (let i = 0; i < frame.drawOrder.length; i++) {
    const layerId = frame.drawOrder[i];
    drawSingleLayer(layerId);
    // Paint unified outer espresso silhouette right after floor shadow (behind legs, far arm, & torso fills)
    if (layerId === 'L01' && isSeamlessUnclad && isLayerVisible('L02') && isLayerVisible('L05')) {
      strokeUnifiedUncladSilhouette();
    }
  }
  if (frame.expression.tellId !== 'none' && isLayerVisible('L08')) {
    drawExpressionTell(
      ctx,
      frame.expression,
      m,
      isFront,
      finish,
      frame.nodes.headFace,
      frame.nodes.crownAnchor,
      inkHex
    );
  }
  } finally {
    activeRenderMedium = prevMedium;
    activeLightingPass = prevLighting;
  }
}

/** Draws the 100% connected Style 4 Soft-Capsule skeleton & Head Forward Orientation Arrow */
function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  hoveredNodeId: CapsuleNodeId | null,
  activeDragNodeId: CapsuleNodeId | null
): void {
  const n = frame.nodes;
  const nearShoulder = frame.layers.L11;
  const farShoulder = frame.layers.L04;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle floor-datum connector anchoring Pelvis Center -> Base Root Pivot (Z = 0.0)
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(95, 209, 196, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(n.pelvisCenter.x, n.pelvisCenter.y);
  ctx.lineTo(n.root.x, n.root.y);
  ctx.stroke();
  ctx.restore();

  // 1. 100% Interconnected Bone Hierarchy (Zero disconnected floating nodes!)
  const links: [number, number, number, number][] = [
    // Continuous Central Spine: Pelvis Center -> Body COM -> Chest Yoke -> Cervical Neck -> Head Pivot -> Crown
    [n.pelvisCenter.x, n.pelvisCenter.y, n.bodyCom.x, n.bodyCom.y],
    [n.bodyCom.x, n.bodyCom.y, n.chestCrossbar.x, n.chestCrossbar.y],
    [n.chestCrossbar.x, n.chestCrossbar.y, n.neckJoint.x, n.neckJoint.y],
    [n.neckJoint.x, n.neckJoint.y, n.headFace.x, n.headFace.y],
    [n.headFace.x, n.headFace.y, n.crownAnchor.x, n.crownAnchor.y],
    // Rigid Chest Crossbar / Shoulder Yoke -> Far & Near Shoulders
    [n.chestCrossbar.x, n.chestCrossbar.y, farShoulder.x, farShoulder.y],
    [n.chestCrossbar.x, n.chestCrossbar.y, nearShoulder.x, nearShoulder.y],
    // 3-Joint Arm Chains: Shoulder -> Elbow -> Hand Nub Socket
    [farShoulder.x, farShoulder.y, n.farElbow.x, n.farElbow.y],
    [n.farElbow.x, n.farElbow.y, n.farHand.x, n.farHand.y],
    [nearShoulder.x, nearShoulder.y, n.nearElbow.x, n.nearElbow.y],
    [n.nearElbow.x, n.nearElbow.y, n.nearHand.x, n.nearHand.y],
    // Rigid Pelvic Crossbar (Hip Yoke): Pelvis Center -> Far & Near Hip Joints
    [n.pelvisCenter.x, n.pelvisCenter.y, n.farHip.x, n.farHip.y],
    [n.pelvisCenter.x, n.pelvisCenter.y, n.nearHip.x, n.nearHip.y],
    // Connected Stub Leg Bones: Hip Joint -> Grounded Foot Node
    [n.farHip.x, n.farHip.y, n.farFoot.x, n.farFoot.y],
    [n.nearHip.x, n.nearHip.y, n.nearFoot.x, n.nearFoot.y],
  ];

  // Dark espresso backing outline for crisp legibility over cream felted wool
  ctx.strokeStyle = 'rgba(20, 30, 32, 0.88)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of links) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();

  ctx.strokeStyle = '#5FD1C4';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Subtle curved Y-Spring motion arcs hugging Torso Core (Spec 2)
  ctx.save();
  ctx.strokeStyle = 'rgba(95, 209, 196, 0.72)';
  ctx.lineWidth = 1.6;
  const cx = n.bodyCom.x;
  const cy = n.bodyCom.y;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(cx + side * 6.5, cy, 8.5, side > 0 ? -0.78 : Math.PI - 0.78, side > 0 ? 0.78 : Math.PI + 0.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + side * 11.5, cy, 10.5, side > 0 ? -0.62 : Math.PI - 0.62, side > 0 ? 0.62 : Math.PI + 0.62);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Sleek Forward Orientation Arrow projecting from Head Pivot along active heading
  const arrow = frame.orientationArrow;
  const dx = arrow.tipX - arrow.originX;
  const dy = arrow.tipY - arrow.originY;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const shaftEnd = Math.max(4, len - 8.5);
  const shaftW = 2.1;
  const headW = 5.4;

  ctx.beginPath();
  ctx.moveTo(arrow.originX + px * shaftW, arrow.originY + py * shaftW);
  ctx.lineTo(arrow.originX + ux * shaftEnd + px * shaftW, arrow.originY + uy * shaftEnd + py * shaftW);
  ctx.lineTo(arrow.originX + ux * shaftEnd + px * headW, arrow.originY + uy * shaftEnd + py * headW);
  ctx.lineTo(arrow.tipX, arrow.tipY);
  ctx.lineTo(arrow.originX + ux * shaftEnd - px * headW, arrow.originY + uy * shaftEnd - py * headW);
  ctx.lineTo(arrow.originX + ux * shaftEnd - px * shaftW, arrow.originY + uy * shaftEnd - py * shaftW);
  ctx.lineTo(arrow.originX - px * shaftW, arrow.originY - py * shaftW);
  ctx.closePath();

  const aGrad = ctx.createLinearGradient(arrow.originX, arrow.originY, arrow.tipX, arrow.tipY);
  aGrad.addColorStop(0, '#4AB8AA');
  aGrad.addColorStop(1, '#9EF3E8');
  ctx.fillStyle = aGrad;
  ctx.fill();
  ctx.strokeStyle = '#142628';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 3. Connected Joint Nodes (Spec 2 crisp compact hierarchy)
  const joints: {
    id: CapsuleNodeId | 'shoulder';
    x: number;
    y: number;
    r: number;
    fill: string;
    ring?: boolean;
  }[] = [
    { id: 'root', x: n.root.x, y: n.root.y, r: 3.4, fill: '#E8883C' },
    { id: 'farFoot', x: n.farFoot.x, y: n.farFoot.y, r: 3.8, fill: '#E8883C' },
    { id: 'nearFoot', x: n.nearFoot.x, y: n.nearFoot.y, r: 4.1, fill: '#E8883C' },
    { id: 'farHip', x: n.farHip.x, y: n.farHip.y, r: 3.6, fill: '#E8883C' },
    { id: 'nearHip', x: n.nearHip.x, y: n.nearHip.y, r: 3.9, fill: '#E8883C' },
    { id: 'pelvisCenter', x: n.pelvisCenter.x, y: n.pelvisCenter.y, r: 4.6, fill: '#E8883C' },
    { id: 'bodyCom', x: n.bodyCom.x, y: n.bodyCom.y, r: 5.0, fill: '#E8883C' },
    { id: 'chestCrossbar', x: n.chestCrossbar.x, y: n.chestCrossbar.y, r: 4.1, fill: '#5FD1C4' },
    { id: 'neckJoint', x: n.neckJoint.x, y: n.neckJoint.y, r: 4.3, fill: '#E8883C', ring: true },
    { id: 'shoulder', x: farShoulder.x, y: farShoulder.y, r: 3.8, fill: '#E8883C' },
    { id: 'shoulder', x: nearShoulder.x, y: nearShoulder.y, r: 4.1, fill: '#E8883C' },
    { id: 'farElbow', x: n.farElbow.x, y: n.farElbow.y, r: 3.4, fill: '#7DD4C8' },
    { id: 'nearElbow', x: n.nearElbow.x, y: n.nearElbow.y, r: 3.6, fill: '#7DD4C8' },
    { id: 'farHand', x: n.farHand.x, y: n.farHand.y, r: 4.0, fill: '#E3B261' },
    { id: 'nearHand', x: n.nearHand.x, y: n.nearHand.y, r: 4.3, fill: '#E3B261' },
    { id: 'headFace', x: n.headFace.x, y: n.headFace.y, r: 4.8, fill: '#E8883C' },
    { id: 'crownAnchor', x: n.crownAnchor.x, y: n.crownAnchor.y, r: 3.9, fill: '#E8883C' },
  ];

  for (const j of joints) {
    if (j.ring) {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r + 4.2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 136, 60, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    const isActive = j.id !== 'shoulder' && activeDragNodeId === j.id;
    const isHover = j.id !== 'shoulder' && hoveredNodeId === j.id;
    if (isActive || isHover) {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r + 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? 'rgba(212, 96, 58, 0.35)' : 'rgba(95, 209, 196, 0.28)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r, 0, Math.PI * 2);
    ctx.fillStyle = j.fill;
    ctx.fill();
    ctx.strokeStyle = '#182426';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
  }

  ctx.restore();
}

const SCRATCH_HIDDEN_NO_SHADOW = new Set<CapsuleLayerId>();

function hiddenWithNoShadow(source: Set<CapsuleLayerId>): Set<CapsuleLayerId> {
  SCRATCH_HIDDEN_NO_SHADOW.clear();
  source.forEach((id) => SCRATCH_HIDDEN_NO_SHADOW.add(id));
  SCRATCH_HIDDEN_NO_SHADOW.add('L01');
  return SCRATCH_HIDDEN_NO_SHADOW;
}

export interface RenderCapsuleStageParams {
  ctx: CanvasRenderingContext2D;
  /** Optional separate transparent canvas for ghosts, trajectory arcs, skeleton handles & badges (used by PixiJS GPU stage so OutlineFilter only wraps puppets) */
  overlayCtx?: CanvasRenderingContext2D | null;
  /** When true, clears ctx transparently instead of blitting staticCanvas (PixiJS renders backdropSprite on GPU) */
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
  /** Shared Studio lighting & shader configuration for live puppet reactivity */
  lightingConfig?: PuppetStudioLightingConfig | null;
  /** Target render context ('portrait_ui' permits sticker border; 'world_3d' auto-disables it) */
  renderContext?: PuppetRenderContext;
}

function drawTintedOnionGhost(
  ctx: CanvasRenderingContext2D,
  onionBuffer: StickerScratchBuffer,
  view: StageViewSlot,
  gFrame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  patterns: PatternBank,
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
    patterns,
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
    lightingConfig,
    renderContext = 'portrait_ui',
  } = params;
  const effectiveSticker = resolveEffectiveStickerEnabled(useStickerFilter, renderContext);

  const patterns = getPatternBank(ctx);
  const hudCtx = overlayCtx ?? ctx;

  // 1. Clear or blit cached static grid & datum backdrop
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (clearTransparent) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  } else if (staticCanvas) {
    ctx.drawImage(staticCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#0E1617';
    ctx.fillRect(0, 0, params.cw * dpr, params.ch * dpr);
  }

  if (overlayCtx) {
    overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
    overlayCtx.clearRect(0, 0, overlayCtx.canvas.width, overlayCtx.canvas.height);
  }

  // 2. Render each visible quadrant view (NE / NW / SE / SW)
  for (let i = 0; i < views.length; i++) {
    const view = views[i];
    const frame = view.frame;

    // Optional tinted stop-motion onion-skinning (prev = cool teal, next = warm terracotta)
    if (onionPrevFrames && stickerBuffer && onionPrevFrames[view.dir]) {
      drawTintedOnionGhost(
        hudCtx,
        stickerBuffer,
        view,
        onionPrevFrames[view.dir],
        preset,
        patterns,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        dpr,
        '#52B3A6',
        0.26
      );
    }
    if (onionNextFrames && stickerBuffer && onionNextFrames[view.dir]) {
      drawTintedOnionGhost(
        hudCtx,
        stickerBuffer,
        view,
        onionNextFrames[view.dir],
        preset,
        patterns,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        dpr,
        '#D4603A',
        0.22
      );
    }

    // Subtle stop-motion trajectory arcs connecting prev -> current -> next keyframe limbs
    if ((onionPrevFrames || onionNextFrames) && stickerBuffer) {
      const pFrame = onionPrevFrames?.[view.dir] ?? null;
      const nFrame = onionNextFrames?.[view.dir] ?? null;
      const arcNodes: CapsuleNodeId[] = ['bodyCom', 'nearHand', 'farHand'];
      hudCtx.save();
      hudCtx.setTransform(
        view.scale * view.mirror * dpr,
        0,
        0,
        view.scale * dpr,
        view.cx * dpr,
        view.floorY * dpr
      );
      hudCtx.setLineDash([3, 3.5]);
      hudCtx.lineWidth = 1.3;
      for (const nodeId of arcNodes) {
        const cur = frame.nodes[nodeId];
        if (pFrame) {
          const prev = pFrame.nodes[nodeId];
          if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 4) {
            hudCtx.strokeStyle = 'rgba(82, 179, 166, 0.45)';
            hudCtx.beginPath();
            hudCtx.moveTo(prev.x, prev.y);
            hudCtx.lineTo(cur.x, cur.y);
            hudCtx.stroke();
            hudCtx.fillStyle = 'rgba(82, 179, 166, 0.65)';
            hudCtx.beginPath();
            hudCtx.arc(prev.x, prev.y, 2.2, 0, Math.PI * 2);
            hudCtx.fill();
          }
        }
        if (nFrame) {
          const next = nFrame.nodes[nodeId];
          if (Math.hypot(cur.x - next.x, cur.y - next.y) > 4) {
            hudCtx.strokeStyle = 'rgba(212, 96, 58, 0.45)';
            hudCtx.beginPath();
            hudCtx.moveTo(cur.x, cur.y);
            hudCtx.lineTo(next.x, next.y);
            hudCtx.stroke();
            hudCtx.fillStyle = 'rgba(212, 96, 58, 0.65)';
            hudCtx.beginPath();
            hudCtx.arc(next.x, next.y, 2.2, 0, Math.PI * 2);
            hudCtx.fill();
          }
        }
      }
      hudCtx.restore();
    }

    // Optional onion-skin motion ghost
    if (showGhosts && ghostFrames) {
      const gFrame = ghostFrames[view.dir];
      hudCtx.save();
      hudCtx.setTransform(
        view.scale * view.mirror * dpr,
        0,
        0,
        view.scale * dpr,
        view.cx * dpr,
        view.floorY * dpr
      );
      hudCtx.globalAlpha = 0.24;
      drawCapsulePuppetCore(hudCtx, gFrame, preset, patterns, hiddenLayers, soloLayers, layerOpacity);
      hudCtx.restore();
    }

    // Optional CPU die-cut cream Sticker border pass (auto-disabled in world_3d & when GPU filter owns it)
    if (effectiveSticker && stickerBuffer && !clearTransparent) {
      const sCtx = stickerBuffer.ctx;
      const dCtx = stickerBuffer.dilatedCtx;
      const sz = stickerBuffer.sizePx;
      const sc = stickerBuffer.pxScale;
      const originX = sz * 0.5;
      const originY = sz * 0.78;

      sCtx.setTransform(1, 0, 0, 1, 0, 0);
      sCtx.clearRect(0, 0, sz, sz);
      sCtx.setTransform(sc * view.mirror, 0, 0, sc, originX, originY);
      drawCapsulePuppetCore(
        sCtx,
        frame,
        preset,
        patterns,
        hiddenWithNoShadow(hiddenLayers),
        soloLayers,
        layerOpacity,
        lightingConfig
      );

      // Tint solid cream silhouette & stamp 10 radial offsets
      dCtx.setTransform(1, 0, 0, 1, 0, 0);
      dCtx.clearRect(0, 0, sz, sz);
      dCtx.drawImage(stickerBuffer.canvas, 0, 0);
      dCtx.globalCompositeOperation = 'source-in';
      dCtx.fillStyle = '#F7F1E5';
      dCtx.fillRect(0, 0, sz, sz);
      dCtx.globalCompositeOperation = 'source-over';

      const drawW = (sz / sc) * view.scale;
      const drawH = (sz / sc) * view.scale;
      const drawX = view.cx - (originX / sc) * view.scale;
      const drawY = view.floorY - (originY / sc) * view.scale;
      const r = 4.2 * view.scale;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        ctx.drawImage(
          stickerBuffer.dilatedCanvas,
          drawX + Math.cos(ang) * r,
          drawY + Math.sin(ang) * r,
          drawW,
          drawH
        );
      }
      ctx.restore();
    }

    // Main Capsule puppet draw with unified silhouette-locked Studio lighting & shader pass
    drawShadedCapsulePuppet(
      ctx,
      frame,
      preset,
      patterns,
      hiddenLayers,
      soloLayers,
      layerOpacity,
      lightingConfig,
      { scale: view.scale, mirror: view.mirror, originX: view.cx, originY: view.floorY, dpr }
    );

    // Optional interconnected skeleton & Forward Orientation Arrow overlay
    if (showSkeleton) {
      const hoveredNodeId =
        hoveredNodeKey && hoveredNodeKey.startsWith(`${view.dir}:`)
          ? (hoveredNodeKey.split(':')[1] as CapsuleNodeId)
          : null;
      const activeDragNodeId =
        activeDragKey && activeDragKey.startsWith(`${view.dir}:`)
          ? (activeDragKey.split(':')[1] as CapsuleNodeId)
          : null;
      hudCtx.save();
      hudCtx.setTransform(
        view.scale * view.mirror * dpr,
        0,
        0,
        view.scale * dpr,
        view.cx * dpr,
        view.floorY * dpr
      );
      drawSkeletonOverlay(hudCtx, frame, hoveredNodeId, activeDragNodeId);
      hudCtx.restore();
    }

    // Optional compact Depth Order debug badge column
    if (debugDepth && solvedDepthByDir) {
      const depth = solvedDepthByDir[view.dir];
      hudCtx.save();
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bx = view.cx - 52;
      const by = view.floorY - 160 * view.scale - 20;
      hudCtx.fillStyle = 'rgba(11, 18, 19, 0.86)';
      hudCtx.strokeStyle = 'rgba(82, 179, 166, 0.4)';
      hudCtx.lineWidth = 1;
      hudCtx.beginPath();
      hudCtx.roundRect(bx, by, 104, 18, 4);
      hudCtx.fill();
      hudCtx.stroke();
      hudCtx.font = '500 9.5px "JetBrains Mono", monospace';
      hudCtx.fillStyle = '#8AE0D4';
      hudCtx.textAlign = 'center';
      hudCtx.fillText(
        `${depth.ordered.length} shown · ${depth.culled.size} hidden`,
        bx + 52,
        by + 12
      );
      hudCtx.restore();
    }
  }
}

export interface RenderCapsulePuppetOptions {
  /** Logical X coordinate of Root (0, 0) ground anchor inside target canvas (defaults to canvas.width / (2 * dpr)) */
  originX?: number;
  /** Logical Y coordinate of Root (0, 0) ground anchor inside target canvas (defaults to canvas.height / dpr - 28) */
  originY?: number;
  /** Puppet uniform scale factor in logical pixels (default 1.0) */
  scale?: number;
  /** Target canvas device pixel ratio (default 1.0) */
  dpr?: number;
  /** Clears target canvas before drawing (default true) */
  clear?: boolean;
  /** Include L01 floor shadow (default true) */
  includeShadow?: boolean;
  /** Optional cardstock / die-cut sticker border pass */
  useStickerFilter?: boolean;
  /** Sticker outline color (default '#F7F1E5') */
  stickerColor?: string;
  /** Sticker border radius in unscaled puppet units (default 4.2) */
  stickerRadius?: number;
  /** Reusable offscreen scratch buffer when useStickerFilter is true */
  stickerBuffer?: StickerScratchBuffer | null;
  hiddenLayers?: Set<CapsuleLayerId>;
  soloLayers?: Set<CapsuleLayerId>;
  layerOpacity?: Partial<Record<CapsuleLayerId, number>>;
  /** Shared Studio lighting & shader configuration */
  lightingConfig?: PuppetStudioLightingConfig | null;
  /** Target render context ('world_3d' auto-disables sticker border) */
  renderContext?: PuppetRenderContext;
}

const EMPTY_LAYER_SET = new Set<CapsuleLayerId>();
const FULL_LAYER_OPACITY: Record<CapsuleLayerId, number> = {
  L01: 1,
  L02: 1,
  L03: 1,
  L04: 1,
  L05: 1,
  L06: 1,
  L07: 1,
  L08: 1,
  L09: 1,
  L10: 1,
  L11: 1,
  L12: 1,
};

/**
 * Standalone single-puppet Canvas2D renderer for Hearth & Roast's PixiJS puppetLayer.
 * Anchors Root (0, 0) at (originX, originY) with zero drafting-grid overhead.
 */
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

  const patterns = getPatternBank(ctx);
  const baseHidden = options.hiddenLayers ?? EMPTY_LAYER_SET;
  const hiddenLayers = includeShadow ? baseHidden : hiddenWithNoShadow(baseHidden);
  const soloLayers = options.soloLayers ?? EMPTY_LAYER_SET;
  const layerOpacity: Record<CapsuleLayerId, number> = options.layerOpacity
    ? { ...FULL_LAYER_OPACITY, ...options.layerOpacity }
    : FULL_LAYER_OPACITY;

  const effectiveSticker = resolveEffectiveStickerEnabled(
    Boolean(options.useStickerFilter),
    options.renderContext ?? 'portrait_ui'
  );

  if (effectiveSticker && options.stickerBuffer) {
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
      patterns,
      hiddenWithNoShadow(hiddenLayers),
      soloLayers,
      layerOpacity,
      options.lightingConfig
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

  drawShadedCapsulePuppet(
    ctx,
    frame,
    preset,
    patterns,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    options.lightingConfig,
    { scale, mirror: frame.mirrorX, originX, originY, dpr }
  );
}

