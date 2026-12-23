import { computeBodyAdaptationFrame } from '../bodyAdaptation';
import {
  buildCapsuleSvgPath,
  clamp,
  computeBentArmGeometry,
  computeCapsuleMetrics,
  computeStubFootLocalGeometry,
} from '../capsuleEngine';
import { DIRECTION_META } from '../constants';
import { evaluatePuppetLightingPass, getCapsuleHalfWidthAtY, shadeHex } from '../capsuleRenderer';
import {
  buildHairSkullSvgTransform,
  buildUnifiedScalpBridgeSvg,
  solveHairRig,
  type HairRigSolution,
} from '../hairEngine';
import { buildLongCurtainSvg } from '../hairFlowRenderer';
import type {
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleRigPreset,
  Direction4,
  FaceDetailStyleId,
  FacialHairStyleId,
  HairAccessoryStyleId,
  HairExtensionStyleId,
  HairSideStyleId,
  LegwearStyleId,
  NeckwearStyleId,
  OuterwearStyleId,
  PuppetRenderContext,
  PuppetStudioLightingConfig,
  WaistBeltStyleId,
  WristwearStyleId,
} from '../types';

const PEEKING_HAIR_EXTENSIONS = new Set<HairExtensionStyleId>([
  'ahoge_sprout',
  'curly_cowlick',
  'high_side_tail',
  'twin_micro_tails',
]);

function buildHairSideLocksSvg(
  style: HairSideStyleId,
  m: ReturnType<typeof computeCapsuleMetrics>,
  hair: string,
  accent: string,
  ink: string,
  sw: number,
  isFront: boolean,
  hasHat: boolean,
  px: number,
  py: number,
  hairRig?: HairRigSolution
): string {
  if (style === 'none') return '';
  const baseAnchorY = hairRig
    ? hairRig.anchors.templeY
    : m.faceLocalY - (hasHat ? 4.5 : 8.0) + py * 0.45;
  const cheekW = hairRig
    ? hairRig.anchors.templeHW
    : getCapsuleHalfWidthAtY(m, m.faceLocalY + 4) + (hasHat ? 1.5 : 2.6);
  const rootInset = hairRig ? hairRig.anchors.sideRootInsetPx : 0;
  const shiftX = isFront ? px * 0.25 : -4.5;
  const lw = f(sw * (isFront ? 0.88 : 0.8));
  const out: string[] = [];

  for (const side of [-1, 1] as const) {
    const isNear = isFront ? side === -1 : side === 1;
    const widthScale = isFront ? (isNear ? 1.08 : 0.86) : isNear ? 1.02 : 0.62;
    const bx = isFront
      ? side * Math.max(4, cheekW + 0.8 - rootInset * 0.6) + shiftX * 0.35
      : side < 0
        ? -Math.max(4, cheekW + 1.2 - rootInset * 0.6) + shiftX * 0.15
        : Math.max(4, cheekW * 0.88 - rootInset * 0.45) + shiftX * 0.25;
    const anchorY =
      hairRig && (hairRig.hatFit.kind === 'full_crown' || hairRig.hatFit.kind === 'rear_wrap')
        ? Math.max(baseAnchorY, hairRig.hatFit.rimYAtX(bx) - 2.5)
        : baseAnchorY;
    if (style === 'ringlet_curls') {
      const coils = isFront ? 4 : 3;
      const rBase = 5.4 * widthScale;
      for (let i = coils - 1; i >= 0; i--) {
        const cy = anchorY + 6 + i * 8.2;
        const cx = bx + side * (i % 2 === 0 ? 1.8 : -0.8) * (1 + i * 0.08);
        out.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rBase * (1 - i * 0.08))}" ry="${f(5.6 * (1 - i * 0.06))}" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>`);
      }
    } else if (style === 'braid_drops' || style === 'ribbon_locks') {
      const links = isFront ? 4 : 3;
      const w = 5.2 * widthScale;
      for (let i = 0; i < links; i++) {
        const cy = anchorY + 7 + i * 7.8;
        const cx = bx + side * (1.2 - i * 0.35);
        out.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(w)}" ry="4.9" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>`);
      }
      if (isFront) {
        const endY = anchorY + 7 + links * 7.8;
        const endX = bx + side * (1.2 - links * 0.35);
        out.push(`<circle cx="${f(endX)}" cy="${f(endY - 4.5)}" r="3.2" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.6)}"/>`);
      }
    } else {
      const len =
        style === 'long_tendrils'
          ? isFront ? 46 : 30
          : style === 'double_twists'
            ? isFront ? 32 : 20
            : style === 'hime_drops'
              ? isFront ? 28 : 19
              : isFront ? 24 : 16;
      const w = (style === 'hime_drops' || style === 'bob_huggers' ? 7.2 : 5.8) * widthScale;
      const tipX = style === 'flared_flicks' ? bx + side * (w * 1.65) : bx - side * 1.6;
      out.push(
        `<path d="M ${f(bx - side * w * 0.7)} ${f(anchorY)} Q ${f(bx + side * w * 0.95)} ${f(anchorY + len * 0.45)} ${f(tipX)} ${f(anchorY + len)} Q ${f(bx - side * w * 0.55)} ${f(anchorY + len * 0.65)} ${f(bx - side * w * 0.95)} ${f(anchorY + 5)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`
      );
    }
  }
  return `<g data-hair-side="${style}">${out.join('')}</g>`;
}

function buildHairExtensionsSvg(
  style: HairExtensionStyleId,
  m: ReturnType<typeof computeCapsuleMetrics>,
  hair: string,
  accent: string,
  ink: string,
  sw: number,
  isFront: boolean,
  hasHat: boolean,
  px: number,
  py: number,
  hairRig?: HairRigSolution
): string {
  if (style === 'none') return '';
  if (hairRig ? hairRig.extHatMode === 'tucked' : hasHat && !PEEKING_HAIR_EXTENSIONS.has(style)) return '';
  const topY = hairRig ? hairRig.anchors.extRootY : m.crownLocalY + (hasHat ? 2.5 : -0.5) + py * 0.25;
  const yawX = hairRig ? hairRig.anchors.extRootX : isFront ? 4.2 + px * 0.4 : -9.5;
  const domeW = hairRig ? hairRig.anchors.crownHW : getCapsuleHalfWidthAtY(m, m.crownLocalY + 18);
  const lw = f(sw * 0.88);
  let inner = '';

  if (style === 'ahoge_sprout' || style === 'curly_cowlick') {
    const ax = isFront ? yawX * 0.7 : yawX * 0.75;
    const ay = hairRig ? topY : hasHat ? topY - 12 : topY + 2;
    inner = `<path d="M ${f(ax - 3)} ${f(ay + 4)} C ${f(ax - 2)} ${f(ay - 14)} ${f(ax + 14)} ${f(ay - 20)} ${f(ax + 15.5)} ${f(ay - 11)} Q ${f(ax + 8)} ${f(ay - 13)} ${f(ax + 3.2)} ${f(ay + 4)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  } else if (style === 'top_knot_bun') {
    const bx = isFront ? yawX * 0.45 : yawX * 0.85;
    const by = topY - 6.5;
    inner =
      `<ellipse cx="${f(bx)}" cy="${f(by)}" rx="12.2" ry="9.8" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>` +
      `<rect x="${f(bx - 7.8)}" y="${f(by + 5.8)}" width="15.6" height="4.4" rx="2.2" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.72)}"/>`;
  } else if (style === 'twin_mini_buns') {
    inner = ([-1, 1] as const)
      .map((side) => {
        const isNear = isFront ? side === -1 : side === 1;
        const bx = isFront
          ? side * (domeW * 0.64) + yawX * 0.45
          : side < 0
            ? -domeW * 0.78
            : domeW * 0.50;
        const by = topY + (isFront ? (isNear ? 1.5 : 3.0) : isNear ? 3.2 : 1.0);
        const br = isNear ? 9.1 : 7.0;
        return `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(br)}" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>` +
          `<rect x="${f(bx - br * 0.65)}" y="${f(by + br * 0.58)}" width="${f(br * 1.3)}" height="3.6" rx="1.8" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.68)}"/>`;
      })
      .join('');
  } else if (style === 'high_side_tail') {
    const side = isFront ? -1 : 1;
    const tx = isFront ? side * (domeW * 0.72) + 2.5 : domeW * 0.56;
    const ty = topY + (hasHat ? 10 : 5);
    inner =
      `<path d="M ${f(tx)} ${f(ty)} C ${f(tx + side * 20)} ${f(ty - 10)} ${f(tx + side * 25)} ${f(ty + 18)} ${f(tx + side * 12)} ${f(ty + 30)} Q ${f(tx + side * 11)} ${f(ty + 16)} ${f(tx + side * 2)} ${f(ty + 8)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>` +
      `<circle cx="${f(tx + side * 1.8)}" cy="${f(ty + 2.5)}" r="4.2" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.7)}"/>`;
  } else if (style === 'braid_crown_halo') {
    const shiftHalo = isFront ? yawX * 0.35 : -8.0;
    inner = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      const sx = shiftHalo + (-0.78 + t * 1.56) * domeW * (t > 0.5 && !isFront ? 0.85 : 1.0);
      const arch = Math.sin(t * Math.PI) * -5.2;
      return `<ellipse cx="${f(sx)}" cy="${f(topY + 6.5 + arch)}" rx="6.2" ry="4.4" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>`;
    }).join('');
  } else if (style === 'twin_micro_tails') {
    inner = ([-1, 1] as const)
      .map((side) => {
        const isNear = isFront ? side === -1 : side === 1;
        const scale = isNear ? 1.04 : 0.8;
        const tx = isFront
          ? side * (domeW * 0.76) + yawX * 0.35
          : side < 0
            ? -domeW * 0.84
            : domeW * 0.56;
        const ty = topY + (hasHat ? 13 : 8) + (isNear ? 1 : -1.5);
        return `<path d="M ${f(tx)} ${f(ty)} Q ${f(tx + side * 13 * scale)} ${f(ty - 2 * scale)} ${f(tx + side * 15 * scale)} ${f(ty + 11 * scale)} Q ${f(tx + side * 6 * scale)} ${f(ty + 11 * scale)} ${f(tx)} ${f(ty + 5 * scale)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>` +
          `<circle cx="${f(tx + side)}" cy="${f(ty + 2.2)}" r="${f(2.8 * scale)}" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.65)}"/>`;
      })
      .join('');
  } else if (style === 'volume_crest') {
    const cx = isFront ? yawX * 0.65 : yawX * 0.78;
    const cy = topY + 2;
    inner = `<path d="M ${f(cx - 17)} ${f(cy + 5)} C ${f(cx - 16)} ${f(cy - 11)} ${f(cx + 10)} ${f(cy - 15)} ${f(cx + 18)} ${f(cy - 3)} Q ${f(cx + 12)} ${f(cy + 6)} ${f(cx - 17)} ${f(cy + 5)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  } else if (style === 'ribbon_loop_puff') {
    const bx = isFront ? yawX * 0.5 : yawX * 0.82;
    const by = topY + 1;
    inner =
      `<ellipse cx="${f(bx - (isFront ? 5 : -5))}" cy="${f(by - 3.5)}" rx="9.2" ry="6.2" fill="${hair}" stroke="${ink}" stroke-width="${lw}"/>` +
      `<ellipse cx="${f(bx - 6.5)}" cy="${f(by + 1.5)}" rx="6.0" ry="3.8" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.72)}"/>` +
      `<ellipse cx="${f(bx + 6.5)}" cy="${f(by + 1.5)}" rx="6.0" ry="3.8" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.72)}"/>` +
      `<circle cx="${f(bx)}" cy="${f(by + 1.5)}" r="2.8" fill="${accent}" stroke="${ink}" stroke-width="${f(sw * 0.7)}"/>`;
  } else if (style === 'cat_tuft_horns') {
    inner = ([-1, 1] as const)
      .map((side) => {
        const isNear = isFront ? side === -1 : side === 1;
        const hx = isFront
          ? side * (domeW * 0.56) + yawX * 0.4
          : side < 0
            ? -domeW * 0.72
            : domeW * 0.46;
        const hy = topY + 5 + (isNear ? 0.8 : -1.2);
        const scale = isNear ? 1.04 : 0.82;
        return `<path d="M ${f(hx - side * 7.5 * scale)} ${f(hy + 2)} Q ${f(hx + side * (isNear ? 3 : 1) * scale)} ${f(hy - 15.5 * scale)} ${f(hx + side * 7.8 * scale)} ${f(hy + 3.5)} Z" fill="${hair}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`;
      })
      .join('');
  }
  return inner ? `<g data-hair-ext="${style}">${inner}</g>` : '';
}

function buildHairAccessorySvg(
  style: HairAccessoryStyleId,
  m: ReturnType<typeof computeCapsuleMetrics>,
  accessory: string,
  ink: string,
  sw: number,
  isFront: boolean,
  hasHat: boolean,
  px: number,
  py: number,
  isGrey: boolean,
  hairRig?: HairRigSolution
): string {
  if (style === 'none') return '';
  const cream = isGrey ? '#ECEFF2' : '#FAF3E7';
  const domeW = getCapsuleHalfWidthAtY(m, m.crownLocalY + 24);
  const ax = hairRig ? hairRig.anchors.accPinX : isFront ? domeW * 0.56 + px * 0.35 : -domeW * 0.58;
  const ay = hairRig
    ? hairRig.anchors.accPinY + hairRig.motion.accBounceY
    : m.crownLocalY + (hasHat ? 30.5 : 21.5) + py * 0.25;
  const rotDeg = hairRig
    ? ((hairRig.anchors.accRotRad + hairRig.motion.accFlutterRad) * 180) / Math.PI
    : isFront ? -12.6 : 10.3;
  const lw = f(sw * 0.72);
  let inner = '';

  if (style === 'pearl_pins') {
    inner =
      `<line x1="-7" y1="0" x2="7" y2="0" stroke="${accessory}" stroke-width="2" stroke-linecap="round"/>` +
      `<circle cx="-5.5" cy="0" r="2.7" fill="${cream}" stroke="${ink}" stroke-width="${lw}"/>` +
      `<circle cx="0" cy="-0.4" r="3.3" fill="${cream}" stroke="${ink}" stroke-width="${lw}"/>` +
      `<circle cx="5.5" cy="0" r="2.7" fill="${cream}" stroke="${ink}" stroke-width="${lw}"/>`;
  } else if (style === 'gold_barrettes') {
    inner =
      `<path d="M -7.5 -3.5 L 7.5 3.5 M -7.5 3.5 L 7.5 -3.5" stroke="${ink}" stroke-width="4.6" stroke-linecap="round"/>` +
      `<path d="M -7.5 -3.5 L 7.5 3.5 M -7.5 3.5 L 7.5 -3.5" stroke="${accessory}" stroke-width="2.2" stroke-linecap="round"/>`;
  } else if (style === 'velvet_bow' || style === 'ribbon_tails') {
    const tails =
      style === 'ribbon_tails'
        ? `<path d="M 0 1 L -6.5 13.5 L -2.2 11.2 Z M 0 1 L 6.5 13.5 L 2.2 11.2 Z" fill="${shadeHex(accessory, -12)}" stroke="${ink}" stroke-width="${lw}"/>`
        : '';
    inner = `${tails}<ellipse cx="-6.5" cy="0" rx="6.2" ry="4.0" fill="${accessory}" stroke="${ink}" stroke-width="${lw}"/><ellipse cx="6.5" cy="0" rx="6.2" ry="4.0" fill="${accessory}" stroke="${ink}" stroke-width="${lw}"/><circle cx="0" cy="0" r="2.8" fill="${accessory}" stroke="${ink}" stroke-width="${lw}"/>`;
  } else if (style === 'star_pin') {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 === 0 ? 7.6 : 3.4;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      return `${f(Math.cos(ang) * r)},${f(Math.sin(ang) * r)}`;
    }).join(' ');
    inner = `<polygon points="${pts}" fill="${accessory}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  } else if (style === 'heart_clip') {
    inner = `<path d="M 0 6.2 C -8.5 1.5 -7.8 -6.8 0 -2 C 7.8 -6.8 8.5 1.5 0 6.2 Z" fill="${accessory}" stroke="${ink}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  } else if (style === 'claw_clip') {
    inner = `<rect x="-8.5" y="-4.5" width="17" height="9" rx="4.2" fill="${shadeHex(accessory, -10)}" stroke="${ink}" stroke-width="${lw}"/>`;
  } else {
    inner = `<circle cx="0" cy="0" r="5.5" fill="${accessory}" stroke="${ink}" stroke-width="${lw}"/>`;
  }
  return `<g data-hair-accessory="${style}" transform="translate(${f(ax)} ${f(ay)}) rotate(${f(rotDeg)})">${inner}</g>`;
}

function f(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

function renderPuppetSvgLayers(
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>,
  showRig: boolean,
  lightingConfig?: PuppetStudioLightingConfig | null
): string {
  const { wardrobe, proportions, finish, physics } = preset;
  const lightingPass = lightingConfig ? evaluatePuppetLightingPass(lightingConfig) : null;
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
  const skullTransform = buildHairSkullSvgTransform(hairRig);
  const isGrey = finish === 'GREYSCALE_STUDY';
  const ink = isGrey
    ? '#2A3136'
    : lightingPass?.inkHexOverride ?? wardrobe.inkHex;
  const sw = lightingPass && !lightingPass.showInkLines ? 0 : bodyAdapt.outlineWidth(wardrobe.inkWidth, 'outer');

  const wool = isGrey ? '#D6DADE' : wardrobe.woolBaseHex;
  const feet = isGrey ? '#BFC5CB' : wardrobe.feetTintHex;
  const garment = isGrey ? '#B3BAC1' : wardrobe.garmentHex;
  const apron = isGrey ? '#89929B' : wardrobe.apronHex;
  const scarf = isGrey ? '#7A838C' : wardrobe.scarfOrBagHex;
  const hair = isGrey ? '#69727B' : wardrobe.hairHex;
  const hat = isGrey ? '#9DA6AF' : wardrobe.hatHex;
  const hairSideStyle: HairSideStyleId = wardrobe.hairSideStyle ?? 'none';
  const hairExtensionStyle: HairExtensionStyleId = wardrobe.hairExtensionStyle ?? 'none';
  const hairAccessoryStyle: HairAccessoryStyleId = wardrobe.hairAccessoryStyle ?? 'none';
  const hairAccessory = isGrey ? '#CFD5DC' : wardrobe.hairAccessoryHex ?? '#E6B86A';
  const hairAccent = isGrey ? '#8A929A' : wardrobe.hairAccessoryHex ?? '#E6B86A';
  const facialHairStyle: FacialHairStyleId = wardrobe.facialHairStyle ?? 'none';
  const facialHair = isGrey ? '#70777F' : wardrobe.facialHairHex ?? hair;
  const faceDetailStyle: FaceDetailStyleId = wardrobe.faceDetailStyle ?? 'none';
  const faceDetail = isGrey ? '#969DA5' : wardrobe.faceDetailHex ?? '#C99672';
  const outerwearStyle: OuterwearStyleId = wardrobe.outerwearStyle ?? 'none';
  const outerwear = isGrey ? '#858D95' : wardrobe.outerwearHex ?? '#7C5A46';
  const neckwearStyle: NeckwearStyleId = wardrobe.neckwearStyle ?? 'none';
  const neckwear = isGrey ? '#808890' : wardrobe.neckwearHex ?? '#A84842';
  const waistBeltStyle: WaistBeltStyleId = wardrobe.waistBeltStyle ?? 'none';
  const waistBelt = isGrey ? '#5B626A' : wardrobe.waistBeltHex ?? '#593C2C';
  const legwearStyle: LegwearStyleId = wardrobe.legwearStyle ?? 'none';
  const legwear = isGrey ? '#C2C8CE' : wardrobe.legwearHex ?? '#E5DAC8';
  const wristwearStyle: WristwearStyleId = wardrobe.wristwearStyle ?? 'none';
  const wristwear = isGrey ? '#8D959D' : wardrobe.wristwearHex ?? '#B08A54';

  const visible = (id: CapsuleLayerId) =>
    soloLayers.size > 0 ? soloLayers.has(id) : !hiddenLayers.has(id);

  const capsulePath = buildCapsuleSvgPath(m, frame.spineBend, frame.chestPuff);
  const clipId = `cap_clip_${frame.direction}`;
  const out: string[] = [
    `<defs><clipPath id="${clipId}"><path d="${capsulePath}"/></clipPath></defs>`,
  ];

  const wrap = (id: CapsuleLayerId, inner: string) => {
    if (!visible(id)) return '';
    const op = layerOpacity[id] ?? 1;
    if (op <= 0.01) return '';
    return `<g data-layer="${id}" opacity="${f(op)}">${inner}</g>`;
  };

  const hasGarment = wardrobe.garmentStyle !== 'none';
  const isSeamlessUnclad =
    !hasGarment &&
    outerwearStyle === 'none' &&
    wardrobe.apronStyle === 'none' &&
    (!wardrobe.footwearStyle || wardrobe.footwearStyle === 'none') &&
    legwearStyle === 'none';
  const sleevedOuterwear =
    outerwearStyle === 'open_cardigan' ||
    outerwearStyle === 'haori_open' ||
    outerwearStyle === 'trench_lapel' ||
    outerwearStyle === 'varsity_shrug';
  const armFill = sleevedOuterwear ? outerwear : hasGarment ? garment : wool;
  const armPathOnly = (bendRad = 0) => {
    const g = computeBentArmGeometry(m.upperArmLength, m.forearmLength, bendRad);
    const { topR, elbowR, tipR } = g;
    let d = `M ${f(-topR)} 0 `;
    if (g.bendRad <= -0.005) {
      d += `Q ${f(-elbowR * 1.04)} ${f(g.elbowY * 0.5)} ${f(-elbowR)} ${f(g.elbowY)} A ${f(elbowR)} ${f(elbowR)} 0 0 0 ${f(g.elbowLeftX)} ${f(g.elbowLeftY)} Q ${f((g.wristLeftX + g.elbowLeftX) * 0.5)} ${f((g.wristLeftY + g.elbowLeftY) * 0.5)} ${f(g.wristLeftX)} ${f(g.wristLeftY)} `;
      d += `A ${f(tipR)} ${f(tipR)} 0 0 0 ${f(g.wristRightX)} ${f(g.wristRightY)} `;
      d += `Q ${f((g.innerForearmX + g.wristRightX) * 0.5)} ${f((g.innerForearmY + g.wristRightY) * 0.5)} ${f(g.innerForearmX)} ${f(g.innerForearmY)} Q ${f(g.innerCornerX)} ${f(g.innerCornerY)} ${f(g.innerUpperX)} ${f(g.innerUpperY)} Q ${f((g.innerUpperX + topR) * 0.5)} ${f(g.innerUpperY * 0.5)} ${f(topR)} 0 `;
    } else if (g.bendRad >= 0.005) {
      d += `Q ${f(-topR * 0.96)} ${f(g.elbowY * 0.45)} ${f(g.innerUpperX)} ${f(g.innerUpperY)} Q ${f(g.innerCornerX)} ${f(g.innerCornerY)} ${f(g.innerForearmX)} ${f(g.innerForearmY)} Q ${f((g.innerForearmX + g.wristLeftX) * 0.5)} ${f((g.innerForearmY + g.wristLeftY) * 0.5)} ${f(g.wristLeftX)} ${f(g.wristLeftY)} `;
      d += `A ${f(tipR)} ${f(tipR)} 0 0 0 ${f(g.wristRightX)} ${f(g.wristRightY)} `;
      d += `Q ${f((g.elbowRightX + g.wristRightX) * 0.5)} ${f((g.elbowRightY + g.wristRightY) * 0.5)} ${f(g.elbowRightX)} ${f(g.elbowRightY)} A ${f(elbowR)} ${f(elbowR)} 0 0 0 ${f(elbowR)} ${f(g.elbowY)} Q ${f(elbowR * 1.04)} ${f(g.elbowY * 0.5)} ${f(topR)} 0 `;
    } else {
      d += `Q ${f(-elbowR * 1.05)} ${f(g.elbowY * 0.5)} ${f(-elbowR)} ${f(g.elbowY)} Q ${f((-elbowR + g.wristLeftX) * 0.5)} ${f((g.elbowY + g.wristLeftY) * 0.5)} ${f(g.wristLeftX)} ${f(g.wristLeftY)} `;
      d += `A ${f(tipR)} ${f(tipR)} 0 0 0 ${f(g.wristRightX)} ${f(g.wristRightY)} `;
      d += `Q ${f((elbowR + g.wristRightX) * 0.5)} ${f((g.elbowY + g.wristRightY) * 0.5)} ${f(elbowR)} ${f(g.elbowY)} Q ${f(elbowR * 1.05)} ${f(g.elbowY * 0.5)} ${f(topR)} 0 `;
    }
    return `${d}A ${f(topR)} ${f(topR)} 0 0 0 ${f(-topR)} 0 Z`;
  };
  const armSvg = (
    x: number,
    y: number,
    rotRad: number,
    isFar: boolean,
    bendRad = 0,
    noStroke = false,
    seamlessShoulder = false
  ) => {
    const deg = (rotRad * 180) / Math.PI;
    const fill = isFar ? shadeHex(armFill, seamlessShoulder ? -10 : -16) : armFill;
    const handFill = isFar ? shadeHex(wool, -18) : wool;
    const g = computeBentArmGeometry(m.upperArmLength, m.forearmLength, bendRad);
    const { topR, elbowR, tipR } = g;
    const wristBendDeg = (g.bendRad * 180) / Math.PI;
    const armPathD = armPathOnly(bendRad);

    let innerSeamSvg = '';
    if (!noStroke && seamlessShoulder && !isFar) {
      const creaseTopY = Math.min(9.5, Math.max(6.2, g.elbowY * 0.56));
      let seamD = '';
      if (isFront) {
        seamD = `M ${f(g.wristLeftX)} ${f(g.wristLeftY)} A ${f(tipR)} ${f(tipR)} 0 0 0 ${f(g.wristRightX)} ${f(g.wristRightY)} `;
        if (g.bendRad <= -0.005) {
          seamD += `Q ${f((g.innerForearmX + g.wristRightX) * 0.5)} ${f((g.innerForearmY + g.wristRightY) * 0.5)} ${f(g.innerForearmX)} ${f(g.innerForearmY)} Q ${f(g.innerCornerX)} ${f(g.innerCornerY)} ${f(g.innerUpperX)} ${f(g.innerUpperY)} `;
        } else if (g.bendRad >= 0.005) {
          seamD += `Q ${f((g.elbowRightX + g.wristRightX) * 0.5)} ${f((g.elbowRightY + g.wristRightY) * 0.5)} ${f(g.elbowRightX)} ${f(g.elbowRightY)} A ${f(elbowR)} ${f(elbowR)} 0 0 0 ${f(elbowR)} ${f(g.elbowY)} `;
        } else {
          seamD += `Q ${f((elbowR + g.wristRightX) * 0.5)} ${f((g.elbowY + g.wristRightY) * 0.5)} ${f(elbowR)} ${f(g.elbowY)} `;
        }
        seamD += `Q ${f(topR * 1.02)} ${f((g.elbowY + creaseTopY) * 0.5)} ${f(topR * 0.86)} ${f(creaseTopY)}`;
      } else {
        seamD = `M ${f(-topR * 0.86)} ${f(creaseTopY)} `;
        if (g.bendRad <= -0.005) {
          seamD += `Q ${f(-topR * 1.02)} ${f((g.elbowY + creaseTopY) * 0.5)} ${f(-elbowR)} ${f(g.elbowY)} A ${f(elbowR)} ${f(elbowR)} 0 0 0 ${f(g.elbowLeftX)} ${f(g.elbowLeftY)} `;
        } else if (g.bendRad >= 0.005) {
          seamD += `Q ${f(-topR * 0.96)} ${f(g.elbowY * 0.5)} ${f(g.innerUpperX)} ${f(g.innerUpperY)} Q ${f(g.innerCornerX)} ${f(g.innerCornerY)} ${f(g.innerForearmX)} ${f(g.innerForearmY)} `;
        } else {
          seamD += `Q ${f(-topR * 1.02)} ${f((g.elbowY + creaseTopY) * 0.5)} ${f(-elbowR)} ${f(g.elbowY)} `;
        }
        seamD += `Q ${f((-elbowR + g.wristLeftX) * 0.5)} ${f((g.elbowY + g.wristLeftY) * 0.5)} ${f(g.wristLeftX)} ${f(g.wristLeftY)} A ${f(tipR)} ${f(tipR)} 0 0 0 ${f(g.wristRightX)} ${f(g.wristRightY)}`;
      }
      innerSeamSvg = `<path d="${seamD}" fill="none" stroke="${ink}" stroke-width="${f(Math.max(1.25, sw * 0.82))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    const cuffY = -tipR * 0.9;
    const cuffInner = hasGarment
      ? `<g transform="translate(${f(g.tipCx)} ${f(g.tipCy)}) rotate(${f(wristBendDeg)})">` +
        `<rect x="${f(-tipR - 2)}" y="${f(cuffY + 2)}" width="${f((tipR + 2) * 2)}" height="${f(tipR * 2.2)}" rx="4" fill="${handFill}"/>` +
        `<path d="M ${f(-tipR - 3)} ${f(cuffY - 3.8)} Q 0 ${f(cuffY - 1.2)} ${f(tipR + 3)} ${f(cuffY - 3.8)} L ${f(tipR + 3)} ${f(cuffY + 2.6)} Q 0 ${f(cuffY + 5.2)} ${f(-tipR - 3)} ${f(cuffY + 2.6)} Z" fill="${shadeHex(fill, -12)}" stroke="${ink}" stroke-width="${f(Math.max(1.1, sw * 0.62))}"/>` +
        `</g>`
      : '';
    const armClipId = `arm_clip_${frame.direction}_${isFar ? 'f' : 'n'}`;
    const creaseAlpha = g.showCrease ? clamp((Math.abs(g.bendRad) - 0.36) / 0.6, 0, 1) * 0.58 : 0;
    const creaseSvg = g.showCrease
      ? `<line x1="${f(g.creaseStartX)}" y1="${f(g.creaseStartY)}" x2="${f(g.creaseEndX)}" y2="${f(g.creaseEndY)}" stroke="${ink}" stroke-width="${f(Math.max(1.1, sw * 0.58))}" stroke-linecap="round" opacity="${f(creaseAlpha)}"/>`
      : '';
    const wristSvg =
      wristwearStyle !== 'none'
        ? `<g data-wristwear="${wristwearStyle}" transform="translate(${f(g.tipCx)} ${f(g.tipCy)}) rotate(${f(wristBendDeg)})"><rect x="${f(-tipR - 1.6)}" y="-6.2" width="${f((tipR + 1.6) * 2)}" height="4.4" rx="2.0" fill="${wristwear}" stroke="${ink}" stroke-width="${f(Math.max(1.0, sw * 0.62))}"/></g>`
        : '';
    const strokeMarkup = noStroke
      ? ''
      : seamlessShoulder && !isFar
        ? innerSeamSvg
        : `<path d="${armPathD}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>`;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})">
      <defs><clipPath id="${armClipId}"><path d="${armPathD}"/></clipPath></defs>
      <path d="${armPathD}" fill="${fill}"/>
      <g clip-path="url(#${armClipId})">${cuffInner}</g>
      ${strokeMarkup}
      ${creaseSvg}
      ${wristSvg}
    </g>`;
  };

  for (const id of frame.drawOrder) {
    if (id === 'L01') {
      const s = frame.shadowScale;
      const rx = 36 * proportions.capsuleWidth * s;
      const ry = 10.5 * s;
      const castDx = lightingPass ? lightingPass.shadowOffsetX * frame.mirrorX : 0;
      const castDy = lightingPass ? lightingPass.shadowOffsetY : 0;
      const castSvg =
        lightingPass && lightingPass.shadowAlpha > 0.005 && (Math.abs(castDx) > 0.4 || Math.abs(castDy) > 0.2)
          ? `<ellipse cx="${f(castDx)}" cy="${f(2.6 + castDy)}" rx="${f(rx * lightingPass.shadowStretchX)}" ry="${f(ry * 0.92)}" fill="#141216" opacity="${f(lightingPass.shadowAlpha * 0.55)}"/>`
          : '';
      const baseOp = lightingPass ? lightingPass.shadowAlpha : 0.34;
      out.push(
        wrap(
          'L01',
          baseOp > 0.005
            ? `${castSvg}<ellipse cx="0" cy="2" rx="${f(rx)}" ry="${f(ry)}" fill="#0C1214" opacity="${f(baseOp)}"/>`
            : ''
        )
      );
      const buildContiguousFootD = (
        hipWorld: { x: number; y: number },
        footNode: { x: number; y: number; rotation: number; scaleX: number; scaleY: number }
      ): { d: string; heelX: number; toeX: number; legTopY: number; hipLX: number; hipLY: number; soleY: number } => {
        const g = computeStubFootLocalGeometry(hipWorld, footNode, isFront);
        const { topLeftX, topRightX, legTopY, hipLX, hipLY, toeX, heelX, soleY, toeTipY, heelCornerY } = g;
        const d =
          `M ${f(topLeftX)} ${f(legTopY + 3.0)} ` +
          `C ${f(topLeftX + 1.4)} ${f(legTopY - 2.0)} ${f(topRightX - 1.4)} ${f(legTopY - 2.0)} ${f(topRightX)} ${f(legTopY + 3.0)} ` +
          `C ${f(topRightX - 0.6)} ${f(hipLY + 4.0)} ${f(toeX + 1.8)} -2.6 ${f(toeX - 0.2)} ${f(toeTipY)} ` +
          `Q ${f(toeX - 1.2)} ${f(soleY)} ${f(toeX - 3.4)} ${f(soleY)} ` +
          `L ${f(heelX + 3.0)} ${f(soleY)} ` +
          `Q ${f(heelX + 1.0)} ${f(soleY)} ${f(heelX + 0.3)} ${f(heelCornerY)} ` +
          `C ${f(heelX - 1.0)} -2.4 ${f(topLeftX + 0.4)} ${f(hipLY + 3.8)} ${f(topLeftX)} ${f(legTopY + 3.0)} Z`;
        return { d, heelX, toeX, legTopY, hipLX, hipLY, soleY };
      };
      if (isSeamlessUnclad && visible('L02') && visible('L05')) {
        const ff = frame.nodes.farFoot;
        const nf = frame.nodes.nearFoot;
        const com = frame.nodes.bodyCom;
        const comDeg = (com.rotation * 180) / Math.PI;
        const farFootPath = buildContiguousFootD(frame.nodes.farHip, ff).d;
        const nearFootPath = buildContiguousFootD(frame.nodes.nearHip, nf).d;
        const farArm = frame.layers.L04;
        const farArmDeg = (farArm.rotation * 180) / Math.PI;
        const nearArm = frame.layers.L11;
        const nearArmDeg = (nearArm.rotation * 180) / Math.PI;
        out.push(
          `<g data-layer="silhouette-ink" fill="none" stroke="${ink}" stroke-width="${f(sw * 2)}" stroke-linejoin="round" stroke-linecap="round">` +
            `<g transform="translate(${f(ff.x)} ${f(ff.y)}) rotate(${f((ff.rotation * 180) / Math.PI)}) scale(${f(ff.scaleX)} ${f(ff.scaleY)})"><path d="${farFootPath}"/></g>` +
            `<g transform="translate(${f(nf.x)} ${f(nf.y)}) rotate(${f((nf.rotation * 180) / Math.PI)}) scale(${f(nf.scaleX)} ${f(nf.scaleY)})"><path d="${nearFootPath}"/></g>` +
            (visible('L04')
              ? `<g transform="translate(${f(farArm.x)} ${f(farArm.y)}) rotate(${f(farArmDeg)})"><path d="${armPathOnly(frame.farElbowBendRad)}"/></g>`
              : '') +
            (visible('L11')
              ? `<g transform="translate(${f(nearArm.x)} ${f(nearArm.y)}) rotate(${f(nearArmDeg)})"><path d="${armPathOnly(frame.nearElbowBendRad)}"/></g>`
              : '') +
            `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(comDeg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})"><path d="${capsulePath}"/></g>` +
            `</g>`
        );
      }
    } else if (id === 'L02') {
      const ff = frame.nodes.farFoot;
      const nf = frame.nodes.nearFoot;
      const buildFootGeom = (
        hipWorld: { x: number; y: number },
        footNode: { x: number; y: number; rotation: number; scaleX: number; scaleY: number }
      ) => {
        const g = computeStubFootLocalGeometry(hipWorld, footNode, isFront);
        const { topLeftX, topRightX, legTopY, hipLY, toeX, heelX, soleY, toeTipY, heelCornerY } = g;
        const d =
          `M ${f(topLeftX)} ${f(legTopY + 3.0)} ` +
          `C ${f(topLeftX + 1.4)} ${f(legTopY - 2.0)} ${f(topRightX - 1.4)} ${f(legTopY - 2.0)} ${f(topRightX)} ${f(legTopY + 3.0)} ` +
          `C ${f(topRightX - 0.6)} ${f(hipLY + 4.0)} ${f(toeX + 1.8)} -2.6 ${f(toeX - 0.2)} ${f(toeTipY)} ` +
          `Q ${f(toeX - 1.2)} ${f(soleY)} ${f(toeX - 3.4)} ${f(soleY)} ` +
          `L ${f(heelX + 3.0)} ${f(soleY)} ` +
          `Q ${f(heelX + 1.0)} ${f(soleY)} ${f(heelX + 0.3)} ${f(heelCornerY)} ` +
          `C ${f(heelX - 1.0)} -2.4 ${f(topLeftX + 0.4)} ${f(hipLY + 3.8)} ${f(topLeftX)} ${f(legTopY + 3.0)} Z`;
        return { d, legTopY, heelX, toeX };
      };
      const footShadow = (node: typeof ff, bobY: number, isFar: boolean) => {
        if (bobY <= 0.6) return '';
        const liftNorm = Math.min(1, Math.max(0, bobY / 12));
        return `<ellipse cx="${f(node.x + 1.5)}" cy="${f((isFar ? -3.0 : 0.0) + 3.2)}" rx="${f(9.2 * (1 - liftNorm * 0.25) * node.scaleX)}" ry="${f(3.0 * (1 - liftNorm * 0.25) * node.scaleY)}" fill="#0C1214" opacity="${f(0.20 * (1 - liftNorm * 0.45))}"/>`;
      };
      const legwearSvg = (color: string, geom: ReturnType<typeof buildFootGeom>) =>
        legwearStyle !== 'none'
          ? `<g data-legwear="${legwearStyle}"><rect x="${f(geom.heelX + 0.5)}" y="${f(geom.legTopY + 1)}" width="${f(geom.toeX - geom.heelX - 1.6)}" height="12.5" rx="3.2" fill="${color}" stroke="${ink}" stroke-width="${f(Math.max(1.0, sw * 0.62))}"/></g>`
          : '';
      const footG = (
        node: typeof ff,
        hip: { x: number; y: number },
        color: string,
        sockColor: string
      ) => {
        const geom = buildFootGeom(hip, node);
        return `<g transform="translate(${f(node.x)} ${f(node.y)}) rotate(${f((node.rotation * 180) / Math.PI)}) scale(${f(node.scaleX)} ${f(node.scaleY)})"><path d="${geom.d}" fill="${color}"${isSeamlessUnclad ? '' : ` stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"`}/>${legwearSvg(sockColor, geom)}</g>`;
      };
      out.push(
        wrap(
          'L02',
          footShadow(ff, frame.farFootBobY, true) +
            footShadow(nf, frame.nearFootBobY, false) +
            footG(ff, frame.nodes.farHip, isSeamlessUnclad ? shadeHex(feet, -10) : shadeHex(feet, -16), shadeHex(legwear, -18)) +
            footG(nf, frame.nodes.nearHip, isSeamlessUnclad ? wool : feet, legwear)
        )
      );
    } else if (id === 'L03' && (wardrobe.hairBackStyle !== 'none' || (!isFront && hairSideStyle !== 'none'))) {
      const hasHat = hairRig.hasHat;
      const style = wardrobe.hairBackStyle;
      const topY = hairRig.anchors.scalpTopY;
      const cheekW = hairRig.anchors.cheekHW + (hasHat ? 0.6 : 1.0);
      const neckW = hairRig.anchors.neckHW + 0.4;
      const rearCx = -11.0;
      const lScale = isFront ? 1.0 : 1.07;
      const rScale = isFront ? 1.0 : 0.88;
      const domePeakX = isFront ? 0 : -4.8;
      const hemCx = isFront ? 0 : rearCx;
      let pathD = '';
      let bunsSvg = '';
      let flowingLongSvg = '';
      if (style === 'soft_bob') {
        const hemY = m.neckLocalY + 13;
        pathD = `M ${f(domePeakX)} ${f(topY)} C ${f(domePeakX + cheekW * 0.68 * rScale)} ${f(topY - 1.2)} ${f(cheekW * 1.07 * rScale)} ${f(topY + 18)} ${f(cheekW * 1.04 * rScale)} ${f(m.faceLocalY + 11)} C ${f(cheekW * 1.03 * rScale)} ${f(hemY - 2)} ${f(neckW * 1.12 * rScale)} ${f(hemY + 6)} ${f(hemCx + neckW * 0.72 * rScale)} ${f(hemY + 9)} Q ${f(hemCx + neckW * 0.34 * rScale)} ${f(hemY + 13)} ${f(hemCx)} ${f(hemY + 11)} Q ${f(hemCx - neckW * 0.34 * lScale)} ${f(hemY + 13)} ${f(-neckW * 0.72 * lScale)} ${f(hemY + 9)} C ${f(-neckW * 1.12 * lScale)} ${f(hemY + 6)} ${f(-cheekW * 1.03 * lScale)} ${f(hemY - 2)} ${f(-cheekW * 1.04 * lScale)} ${f(m.faceLocalY + 11)} C ${f(-cheekW * 1.07 * lScale)} ${f(topY + 18)} ${f(domePeakX - cheekW * 0.68 * lScale)} ${f(topY - 1.2)} ${f(domePeakX)} ${f(topY)} Z`;
      } else if (style === 'long_curtain') {
        flowingLongSvg = buildLongCurtainSvg({
          m,
          hairHex: hair,
          inkHex: ink,
          inkW: sw,
          isFront,
          hasHat,
          hairLagRad: frame.hairLagRad,
          hairTipLagRad: frame.hairTipLagRad,
          waddleRollRad: frame.waddleRollRad,
          phase: frame.phase,
          finish: preset.finish,
          shadeHex,
          hairRig,
        });
      } else if (style === 'low_buns') {
        const hemY = m.neckLocalY + 5;
        bunsSvg = [-1, 1]
          .map((side) => {
            const isNearSide = isFront ? side === -1 : side === 1;
            const bx = isFront
              ? side * (cheekW * (isNearSide ? 0.9 : 0.8)) + 2.5
              : side < 0
                ? -cheekW * 0.96
                : cheekW * 0.62;
            const by = m.faceLocalY + (isFront ? (isNearSide ? 14 : 11) : isNearSide ? 14 : 10);
            const br = isNearSide ? 12.8 : 10.6;
            return `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(br)}" fill="${hair}" stroke="${ink}" stroke-width="${f(sw)}"/>`;
          })
          .join('');
        pathD = `M ${f(domePeakX)} ${f(topY)} C ${f(domePeakX + cheekW * 0.7 * rScale)} ${f(topY - 1)} ${f(cheekW * 1.02 * rScale)} ${f(topY + 18)} ${f(cheekW * 0.96 * rScale)} ${f(m.faceLocalY + 9)} Q ${f(neckW * 1.02 * rScale)} ${f(hemY + 6)} ${f(hemCx + neckW * 0.45 * rScale)} ${f(hemY + 9)} Q ${f(hemCx)} ${f(hemY + 11)} ${f(hemCx - neckW * 0.45 * lScale)} ${f(hemY + 9)} Q ${f(-neckW * 1.02 * lScale)} ${f(hemY + 6)} ${f(-cheekW * 0.96 * lScale)} ${f(m.faceLocalY + 9)} C ${f(-cheekW * 1.02 * lScale)} ${f(topY + 18)} ${f(domePeakX - cheekW * 0.7 * lScale)} ${f(topY - 1)} ${f(domePeakX)} ${f(topY)} Z`;
      } else if (style !== 'none') {
        const hemY = m.neckLocalY + 9;
        pathD = `M ${f(domePeakX)} ${f(topY)} C ${f(domePeakX + cheekW * 0.65 * rScale)} ${f(topY - 3)} ${f(cheekW * 1.08 * rScale)} ${f(topY + 10)} ${f(cheekW * 1.06 * rScale)} ${f(m.faceLocalY - 3)} Q ${f(cheekW * 1.18 * rScale)} ${f(m.faceLocalY + 10)} ${f(cheekW * rScale)} ${f(m.faceLocalY + 17)} Q ${f(neckW * 1.14 * rScale)} ${f(hemY + 4)} ${f(hemCx + neckW * 0.68 * rScale)} ${f(hemY + 8)} Q ${f(hemCx + neckW * 0.3 * rScale)} ${f(hemY + 14)} ${f(hemCx)} ${f(hemY + 9)} Q ${f(hemCx - neckW * 0.3 * lScale)} ${f(hemY + 14)} ${f(-neckW * 0.68 * lScale)} ${f(hemY + 8)} Q ${f(-neckW * 1.14 * lScale)} ${f(hemY + 4)} ${f(-cheekW * lScale)} ${f(m.faceLocalY + 17)} Q ${f(-cheekW * 1.18 * lScale)} ${f(m.faceLocalY + 10)} ${f(-cheekW * 1.06 * lScale)} ${f(m.faceLocalY - 3)} C ${f(-cheekW * 1.08 * lScale)} ${f(topY + 10)} ${f(domePeakX - cheekW * 0.65 * lScale)} ${f(topY - 3)} ${f(domePeakX)} ${f(topY)} Z`;
      }
      const backHairPath = flowingLongSvg
        ? flowingLongSvg
        : pathD
          ? `<path d="${pathD}" fill="${hair}" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>`
          : '';
      const rearSidePeek = !isFront
        ? buildHairSideLocksSvg(
            hairSideStyle,
            m,
            hair,
            hairAccent,
            ink,
            sw,
            false,
            hasHat,
            frame.faceParallaxX,
            frame.faceParallaxY,
            hairRig
          )
        : '';
      out.push(
        wrap(
          'L03',
          `<g transform="${skullTransform}">${rearSidePeek}${bunsSvg}${backHairPath}</g>`
        )
      );
    } else if (id === 'L04') {
      const l = frame.layers.L04;
      out.push(wrap('L04', armSvg(l.x, l.y, l.rotation, true, frame.farElbowBendRad, isSeamlessUnclad)));
    } else if (id === 'L05') {
      const com = frame.nodes.bodyCom;
      const deg = (com.rotation * 180) / Math.PI;
      const neckY = m.neckLocalY;
      const nf = frame.nodes.nearFoot;
      const nfg = computeStubFootLocalGeometry(frame.nodes.nearHip, nf, isFront);
      const nearFootSvgD =
        `M ${f(nfg.topLeftX)} ${f(nfg.legTopY + 3.0)} ` +
        `C ${f(nfg.topLeftX + 1.4)} ${f(nfg.legTopY - 2.0)} ${f(nfg.topRightX - 1.4)} ${f(nfg.legTopY - 2.0)} ${f(nfg.topRightX)} ${f(nfg.legTopY + 3.0)} ` +
        `C ${f(nfg.topRightX - 0.6)} ${f(nfg.hipLY + 4.0)} ${f(nfg.toeX + 1.8)} -2.6 ${f(nfg.toeX - 0.2)} ${f(nfg.toeTipY)} ` +
        `Q ${f(nfg.toeX - 1.2)} ${f(nfg.soleY)} ${f(nfg.toeX - 3.4)} ${f(nfg.soleY)} ` +
        `L ${f(nfg.heelX + 3.0)} ${f(nfg.soleY)} ` +
        `Q ${f(nfg.heelX + 1.0)} ${f(nfg.soleY)} ${f(nfg.heelX + 0.3)} ${f(nfg.heelCornerY)} ` +
        `C ${f(nfg.heelX - 1.0)} -2.4 ${f(nfg.topLeftX + 0.4)} ${f(nfg.hipLY + 3.8)} ${f(nfg.topLeftX)} ${f(nfg.legTopY + 3.0)} Z`;
      const nearHipBlendSvg =
        isSeamlessUnclad && visible('L02')
          ? `<g transform="translate(${f(nf.x)} ${f(nf.y)}) rotate(${f((nf.rotation * 180) / Math.PI)}) scale(${f(nf.scaleX)} ${f(nf.scaleY)})">` +
            `<path d="${nearFootSvgD}" fill="${wool}"/>` +
            `<path d="M ${f(nfg.hipLX + (isFront ? 7.2 : -7.2))} ${f(nfg.hipLY + 1.6)} Q ${f(nfg.hipLX + (isFront ? 1.0 : -1.0))} ${f(nfg.hipLY + 4.8)} ${f(nfg.hipLX + (isFront ? -6.0 : 6.0))} ${f(nfg.hipLY + 2.6)}" fill="none" stroke="${ink}" stroke-width="${f(Math.max(1.2, sw * 0.54))}" stroke-linecap="round" opacity="0.46"/>` +
            `</g>`
          : '';
      out.push(
        wrap(
          'L05',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">
            <path d="${capsulePath}" fill="${wool}"/>
            <g clip-path="url(#${clipId})">
              <ellipse cx="${f(isFront ? m.topHalfW * 0.24 : -m.topHalfW * 0.24)}" cy="${f(m.crownLocalY + m.bodyHeight * 0.16)}" rx="${f(m.cheekHalfW * 0.72)}" ry="${f(m.bodyHeight * 0.14)}" fill="#FFFDF7" opacity="0.28"/>
              <ellipse cx="${f(isFront ? -m.baseHalfW * 0.96 : m.baseHalfW * 0.96)}" cy="${f(m.crownLocalY + m.bodyHeight * 0.56)}" rx="${f(m.baseHalfW * 0.42)}" ry="${f(m.bodyHeight * 0.58)}" fill="${shadeHex(wool, -24)}" opacity="0.18"/>
              <ellipse cx="0" cy="${f(neckY + 2)}" rx="${f(m.neckHalfW * 0.85)}" ry="3.8" fill="${shadeHex(wool, -18)}" opacity="${isSeamlessUnclad ? '0.05' : '0.11'}"/>
              <ellipse cx="0" cy="${f(m.bottomLocalY + 6)}" rx="${f(m.baseHalfW * 0.92)}" ry="12" fill="${shadeHex(wool, -20)}" opacity="0.12"/>
            </g>
            ${isSeamlessUnclad ? '' : `<path d="${capsulePath}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>`}
          </g>${nearHipBlendSvg}`
        )
      );
    } else if (id === 'L06' && (hasGarment || outerwearStyle !== 'none')) {
      const com = frame.nodes.bodyCom;
      const deg = (com.rotation * 180) / Math.PI;
      const style = wardrobe.garmentStyle;
      const collarY = m.chestLocalY - (style === 'turtleneck' ? 11 : 7) + (isFront ? 0 : -1.5);
      const collarDrop = isFront ? (style === 'cardigan' ? 11.5 : 9.0) : -3.5;
      const cx = isFront ? 9.0 : -10.5;
      const collarHW = getCapsuleHalfWidthAtY(m, collarY) + 1.5;
      const hemY = m.bottomLocalY + 5;
      const rollW = collarHW + 2.8;
      const rollDrop = isFront ? 10 : -3.5;
      const cardiganOpenHW = clamp(collarHW * 0.42, 12.0, 16.0);
      const cardiganTeeFill = finish === 'GREYSCALE_STUDY' ? '#C4CBD2' : '#D9CABA';
      const neckSpanW = Math.max(1, m.baseHalfW + 8);
      const neckYAtX = (x: number) => {
        const t = (clamp(x / neckSpanW, -1, 1) + 1) * 0.5;
        return collarY + 2 * (1 - t) * t * collarDrop;
      };
      const cLeftX = cx - cardiganOpenHW - 1.8;
      const cRightX = cx + cardiganOpenHW + 1.8;
      const cLeftY = neckYAtX(cLeftX);
      const cRightY = neckYAtX(cRightX);
      const cScoopLowY = Math.max(cLeftY, cRightY) + 12.0;
      const innerGarment = hasGarment
        ? `<path d="M ${f(-m.baseHalfW - 8)} ${f(collarY)} Q ${f(cx)} ${f(collarY + collarDrop)} ${f(m.baseHalfW + 8)} ${f(collarY)} L ${f(m.baseHalfW + 8)} ${f(hemY)} L ${f(-m.baseHalfW - 8)} ${f(hemY)} Z" fill="${garment}"/>` +
          (style === 'cardigan' && isFront
            ? `<path d="M ${f(cLeftX)} ${f(cLeftY)} Q ${f(cx)} ${f(cScoopLowY)} ${f(cRightX)} ${f(cRightY)} Q ${f(cx + cardiganOpenHW * 0.80 + 2.0)} ${f(m.chestLocalY + 26)} ${f(cx + cardiganOpenHW * 0.56)} ${f(hemY)} L ${f(cx - cardiganOpenHW * 0.56)} ${f(hemY)} Q ${f(cx - cardiganOpenHW * 0.80 - 2.0)} ${f(m.chestLocalY + 26)} ${f(cLeftX)} ${f(cLeftY)} Z" fill="${cardiganTeeFill}"/>` +
              `<path d="M ${f(cLeftX + 0.6)} ${f(cLeftY + 1.0)} Q ${f(cx)} ${f(cScoopLowY + 1.2)} ${f(cRightX - 0.6)} ${f(cRightY + 1.0)}" fill="none" stroke="${shadeHex(cardiganTeeFill, -32)}" stroke-width="${f(Math.max(1.25, sw * 0.6))}"/>` +
              `<path d="M ${f(cLeftX)} ${f(cLeftY + 0.5)} Q ${f(cx - cardiganOpenHW * 0.80 - 1.6)} ${f(m.chestLocalY + 26)} ${f(cx - cardiganOpenHW * 0.56)} ${f(hemY)} M ${f(cRightX)} ${f(cRightY + 0.5)} Q ${f(cx + cardiganOpenHW * 0.80 + 1.6)} ${f(m.chestLocalY + 26)} ${f(cx + cardiganOpenHW * 0.56)} ${f(hemY)}" fill="none" stroke="${ink}" stroke-width="${f(Math.max(1.2, sw * 0.66))}"/>`
            : `<path d="M ${f(-collarHW - 1)} ${f(collarY + 0.5)} Q ${f(cx)} ${f(collarY + collarDrop * 0.68)} ${f(collarHW + 1)} ${f(collarY + 0.5)}" fill="none" stroke="${ink}" stroke-width="${f(Math.max(1.25, sw * 0.62))}"/>`)
        : '';
      const collarDetail =
        hasGarment && style === 'turtleneck'
          ? `<path d="M ${f(-rollW)} ${f(collarY - 5)} Q ${f(cx)} ${f(collarY + rollDrop - 10)} ${f(rollW)} ${f(collarY - 5)} Q ${f(rollW + 2.6)} ${f(collarY + 1.5)} ${f(rollW - 1)} ${f(collarY + 6.5)} Q ${f(cx)} ${f(collarY + rollDrop + 5.5)} ${f(-rollW + 1)} ${f(collarY + 6.5)} Q ${f(-rollW - 2.6)} ${f(collarY + 1.5)} ${f(-rollW)} ${f(collarY - 5)} Z" fill="${shadeHex(garment, 6)}" stroke="${ink}" stroke-width="${f(sw * 0.92)}"/>`
          : '';
      const outerGap = isFront ? 11.5 : 0;
      const outerSvg =
        outerwearStyle !== 'none'
          ? `<g data-outerwear="${outerwearStyle}">` +
            (isFront
              ? `<path d="M ${f(-m.baseHalfW - 8)} ${f(collarY - 2)} L ${f(cx - outerGap)} ${f(collarY + 2)} L ${f(cx - outerGap * 0.85)} ${f(hemY)} L ${f(-m.baseHalfW - 8)} ${f(hemY)} Z" fill="${outerwear}" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>` +
                `<path d="M ${f(cx + outerGap)} ${f(collarY + 2)} L ${f(m.baseHalfW + 8)} ${f(collarY - 2)} L ${f(m.baseHalfW + 8)} ${f(hemY)} L ${f(cx + outerGap * 0.85)} ${f(hemY)} Z" fill="${outerwear}" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>`
              : `<path d="M ${f(-m.baseHalfW - 8)} ${f(collarY - 2)} Q ${f(cx)} ${f(collarY - 5.5)} ${f(m.baseHalfW + 8)} ${f(collarY - 2)} L ${f(m.baseHalfW + 8)} ${f(hemY)} L ${f(-m.baseHalfW - 8)} ${f(hemY)} Z" fill="${outerwear}"/>` +
                `<path d="M ${f(cx)} ${f(collarY - 4)} L ${f(cx - 1.2)} ${f(hemY)}" fill="none" stroke="${ink}" stroke-width="${f(sw * 0.68)}"/>`) +
            `</g>`
          : '';
      out.push(
        wrap(
          'L06',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">
            <g clip-path="url(#${clipId})">${innerGarment}${outerSvg}</g>
            <path d="${capsulePath}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>
            ${collarDetail}
          </g>`
        )
      );
    } else if (
      id === 'L07' &&
      (wardrobe.apronStyle !== 'none' ||
        wardrobe.scarfOrBagStyle !== 'none' ||
        neckwearStyle !== 'none' ||
        waistBeltStyle !== 'none')
    ) {
      const com = frame.nodes.bodyCom;
      const deg = ((com.rotation + frame.apronLagRad * 0.22) * 180) / Math.PI;
      const waistY = m.chestLocalY + 12;
      const bottomY = m.bottomLocalY + 2;
      const cx = isFront ? 7.0 : -10.5;
      const parts: string[] = [];

      if (wardrobe.apronStyle !== 'none') {
        const isBib = wardrobe.apronStyle === 'bib_apron';
        const rearSkirt =
          `<path d="M ${f(-m.baseHalfW - 4)} ${f(waistY + 2)} Q ${f(cx)} ${f(waistY - 4.5)} ${f(m.baseHalfW + 4)} ${f(waistY + 2)} L ${f(m.baseHalfW + 6)} ${f(bottomY + 4)} L ${f(-m.baseHalfW - 6)} ${f(bottomY + 4)} Z" fill="${apron}"/>` +
          `<path d="M ${f(cx)} ${f(waistY + 4)} Q ${f(cx + 1.0)} ${f((waistY + bottomY) * 0.55)} ${f(cx - 0.5)} ${f(bottomY + 4)}" fill="none" stroke="${ink}" stroke-width="${f(sw * 0.68)}"/>`;
        const shoulderExitY = m.chestLocalY - 13;
        const shoulderEdgeHW = getCapsuleHalfWidthAtY(m, shoulderExitY) + 5;
        const strapsSvg = isBib
          ? isFront
            ? `<path d="M ${f(cx - 17)} ${f(waistY - 11)} Q ${f(cx - 26)} ${f(m.chestLocalY - 4)} ${f(-shoulderEdgeHW)} ${f(shoulderExitY)}" fill="none" stroke="${ink}" stroke-width="6.2" stroke-linecap="round"/>` +
              `<path d="M ${f(cx - 17)} ${f(waistY - 11)} Q ${f(cx - 26)} ${f(m.chestLocalY - 4)} ${f(-shoulderEdgeHW)} ${f(shoulderExitY)}" fill="none" stroke="${shadeHex(apron, 10)}" stroke-width="3.2" stroke-linecap="round"/>` +
              `<path d="M ${f(cx + 17)} ${f(waistY - 11)} Q ${f(cx + 26)} ${f(m.chestLocalY - 4)} ${f(shoulderEdgeHW)} ${f(shoulderExitY)}" fill="none" stroke="${ink}" stroke-width="6.2" stroke-linecap="round"/>` +
              `<path d="M ${f(cx + 17)} ${f(waistY - 11)} Q ${f(cx + 26)} ${f(m.chestLocalY - 4)} ${f(shoulderEdgeHW)} ${f(shoulderExitY)}" fill="none" stroke="${shadeHex(apron, 10)}" stroke-width="3.2" stroke-linecap="round"/>`
            : `<path d="M ${f(-shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} ${f(cx + 19)} ${f(waistY + 4)}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>` +
              `<path d="M ${f(-shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} ${f(cx + 19)} ${f(waistY + 4)}" fill="none" stroke="${shadeHex(apron, 4)}" stroke-width="3.4" stroke-linecap="round"/>` +
              `<path d="M ${f(shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} ${f(cx - 19)} ${f(waistY + 4)}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>` +
              `<path d="M ${f(shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} ${f(cx - 19)} ${f(waistY + 4)}" fill="none" stroke="${shadeHex(apron, 4)}" stroke-width="3.4" stroke-linecap="round"/>`
          : '';
        const apronBody = isFront
          ? isBib
            ? strapsSvg +
              `<path d="M ${f(cx - 19)} ${f(waistY - 13)} Q ${f(cx)} ${f(waistY - 8.5)} ${f(cx + 19)} ${f(waistY - 13)} Q ${f(cx + 25)} ${f(waistY - 2)} ${f(m.baseHalfW + 4)} ${f(waistY + 4)} L ${f(m.baseHalfW + 6)} ${f(bottomY + 2)} Q ${f(cx)} ${f(bottomY + 6)} ${f(-m.baseHalfW - 6)} ${f(bottomY + 2)} L ${f(-m.baseHalfW - 4)} ${f(waistY + 4)} Q ${f(cx - 25)} ${f(waistY - 2)} ${f(cx - 19)} ${f(waistY - 13)} Z" fill="${apron}" stroke="${ink}" stroke-width="${f(sw * 0.92)}"/>` +
              `<rect x="${f(cx - 12.5)}" y="${f(waistY + 8)}" width="25" height="15.5" rx="5" fill="${shadeHex(apron, -8)}" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>`
            : `<path d="M ${f(-m.baseHalfW - 2)} ${f(waistY)} Q ${f(cx)} ${f(waistY + 7.5)} ${f(m.baseHalfW + 2)} ${f(waistY)} L ${f(m.baseHalfW + 4)} ${f(bottomY + 1)} Q ${f(cx)} ${f(bottomY + 5)} ${f(-m.baseHalfW - 4)} ${f(bottomY + 1)} Z" fill="${apron}" stroke="${ink}" stroke-width="${f(sw * 0.92)}"/>`
          : rearSkirt +
            strapsSvg +
            `<path d="M ${f(-m.baseHalfW - 2)} ${f(waistY + 2)} Q ${f(cx)} ${f(waistY - 4.5)} ${f(m.baseHalfW + 2)} ${f(waistY + 2)} L ${f(m.baseHalfW + 2)} ${f(waistY + 9.5)} Q ${f(cx)} ${f(waistY + 3.0)} ${f(-m.baseHalfW - 2)} ${f(waistY + 9.5)} Z" fill="${apron}" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>` +
            `<ellipse cx="${f(cx - 7.5)}" cy="${f(waistY + 2.5)}" rx="7.8" ry="4.8" fill="${shadeHex(apron, 8)}" stroke="${ink}" stroke-width="${f(sw * 0.8)}"/>` +
            `<ellipse cx="${f(cx + 7.5)}" cy="${f(waistY + 2.5)}" rx="7.8" ry="4.8" fill="${shadeHex(apron, 8)}" stroke="${ink}" stroke-width="${f(sw * 0.8)}"/>` +
            `<rect x="${f(cx - 4)}" y="${f(waistY - 0.7)}" width="8" height="8.4" rx="3.8" fill="${shadeHex(apron, -4)}" stroke="${ink}" stroke-width="${f(sw * 0.8)}"/>`;
        parts.push(
          `<g clip-path="url(#${clipId})">${apronBody}</g><path d="${capsulePath}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>`
        );
      }

      if (wardrobe.scarfOrBagStyle === 'knit_scarf') {
        const sy = m.neckLocalY + 3.2 + (isFront ? 0.5 : -1.2);
        const scarfHW = getCapsuleHalfWidthAtY(m, sy) + 2.8;
        const arcDrop = isFront ? 8.2 : -3.5;
        const scarfCx = isFront ? 4.0 : -10.5;
        const tx = isFront ? 13.5 : -12.0;
        const ky = sy + arcDrop * 0.62 + 2.0;
        const frontTailAndKnot = isFront
          ? `<path d="M ${f(tx - 6)} ${f(sy + arcDrop * 0.65 + 5.5)} Q ${f(tx - 7.2)} ${f(sy + arcDrop * 0.65 + 17.5)} ${f(tx - 7.6)} ${f(sy + arcDrop * 0.65 + 28.5)} Q ${f(tx)} ${f(sy + arcDrop * 0.65 + 31.3)} ${f(tx + 7.6)} ${f(sy + arcDrop * 0.65 + 28.5)} Q ${f(tx + 7.2)} ${f(sy + arcDrop * 0.65 + 17.5)} ${f(tx + 6)} ${f(sy + arcDrop * 0.65 + 5.5)} Z" fill="${scarf}" stroke="${ink}" stroke-width="${f(sw * 0.88)}"/>`
          : '';
        const frontKnot = isFront
          ? `<path d="M ${f(tx - 6.6)} ${f(ky - 3.6)} Q ${f(tx)} ${f(ky - 5.2)} ${f(tx + 6.6)} ${f(ky - 3.6)} Q ${f(tx + 7.6)} ${f(ky + 1.2)} ${f(tx + 5.8)} ${f(ky + 4.8)} Q ${f(tx)} ${f(ky + 6.0)} ${f(tx - 5.8)} ${f(ky + 4.8)} Q ${f(tx - 7.6)} ${f(ky + 1.2)} ${f(tx - 6.6)} ${f(ky - 3.6)} Z" fill="${shadeHex(scarf, 8)}" stroke="${ink}" stroke-width="${f(sw * 0.82)}"/>`
          : '';
        parts.push(
          frontTailAndKnot +
            `<path d="M ${f(-scarfHW)} ${f(sy - 5.2)} Q ${f(scarfCx)} ${f(sy + arcDrop - 7.8)} ${f(scarfHW)} ${f(sy - 5.2)} Q ${f(scarfHW + 2.8)} ${f(sy + 1.8)} ${f(scarfHW - 0.8)} ${f(sy + 7.6)} Q ${f(scarfCx)} ${f(sy + arcDrop + 7.6)} ${f(-scarfHW + 0.8)} ${f(sy + 7.6)} Q ${f(-scarfHW - 2.8)} ${f(sy + 1.8)} ${f(-scarfHW)} ${f(sy - 5.2)} Z" fill="${scarf}" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>` +
            frontKnot
        );
      } else if (wardrobe.scarfOrBagStyle === 'crossbody_satchel') {
        const startY = m.chestLocalY - 9;
        const endY = m.bottomLocalY - 12;
        const startX = (isFront ? -1 : 1) * (getCapsuleHalfWidthAtY(m, startY) + 3);
        const endX = (isFront ? 1 : -1) * getCapsuleHalfWidthAtY(m, endY) * 0.64;
        const bagX = isFront ? endX : endX - 2.5;
        const ctrlX = isFront ? 8.5 : -10.5;
        const ctrlY = (startY + endY) * 0.5 + (isFront ? 7 : -3.0);
        const pouchSvg = isFront
          ? `<rect x="${f(bagX - 11.5)}" y="${f(endY - 9)}" width="23" height="17" rx="5" fill="${scarf}" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>` +
            `<path d="M ${f(bagX - 11.5)} ${f(endY - 5)} Q ${f(bagX - 11.5)} ${f(endY - 10)} ${f(bagX)} ${f(endY - 10)} Q ${f(bagX + 11.5)} ${f(endY - 10)} ${f(bagX + 11.5)} ${f(endY - 5)} L ${f(bagX + 11.5)} ${f(endY - 1)} Q ${f(bagX)} ${f(endY + 3)} ${f(bagX - 11.5)} ${f(endY - 1)} Z" fill="${shadeHex(scarf, 12)}" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>` +
            `<circle cx="${f(bagX)}" cy="${f(endY - 0.5)}" r="2.5" fill="#E8BA67" stroke="${ink}" stroke-width="1.1"/>`
          : `<rect x="${f(bagX - 10.5)}" y="${f(endY - 8.5)}" width="21" height="16.5" rx="5" fill="${shadeHex(scarf, -10)}" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>` +
            `<line x1="${f(bagX - 8.5)}" y1="${f(endY - 2.5)}" x2="${f(bagX + 8.5)}" y2="${f(endY - 2.5)}" stroke="rgba(59,40,30,0.34)" stroke-width="1.2"/>`;
        parts.push(
          `<g clip-path="url(#${clipId})">` +
            `<path d="M ${f(startX)} ${f(startY)} Q ${f(ctrlX)} ${f(ctrlY)} ${f(endX)} ${f(endY)}" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>` +
            `<path d="M ${f(startX)} ${f(startY)} Q ${f(ctrlX)} ${f(ctrlY)} ${f(endX)} ${f(endY)}" fill="none" stroke="${scarf}" stroke-width="3.8" stroke-linecap="round"/>` +
            `</g><path d="${capsulePath}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>` +
            pouchSvg
        );
      }

      if (waistBeltStyle !== 'none') {
        const beltY = waistY + 2.5;
        const beltHW = getCapsuleHalfWidthAtY(m, beltY) + 1.5;
        const drop = isFront ? 5.0 : -3.5;
        parts.push(
          `<g data-waist-belt="${waistBeltStyle}"><g clip-path="url(#${clipId})">` +
            `<path d="M ${f(-beltHW)} ${f(beltY - 3.6)} Q ${f(cx)} ${f(beltY + drop - 3.6)} ${f(beltHW)} ${f(beltY - 3.6)} L ${f(beltHW)} ${f(beltY + 3.6)} Q ${f(cx)} ${f(beltY + drop + 3.6)} ${f(-beltHW)} ${f(beltY + 3.6)} Z" fill="${waistBelt}" stroke="${ink}" stroke-width="${f(sw * 0.78)}"/>` +
            `</g>` +
            (isFront
              ? `<rect x="${f(cx - 5.2)}" y="${f(beltY + drop * 0.5 - 4.2)}" width="10.4" height="8.4" rx="2.0" fill="none" stroke="#E2B963" stroke-width="2.1"/>`
              : '') +
            `</g>`
        );
      }

      if (neckwearStyle !== 'none') {
        const ny = m.neckLocalY + 4.2;
        const nx = isFront ? 6.5 : -10.5;
        const nHW = getCapsuleHalfWidthAtY(m, ny) + 2.0;
        const nDrop = isFront ? 6.5 : -3.5;
        parts.push(
          `<g data-neckwear="${neckwearStyle}">` +
            `<path d="M ${f(-nHW)} ${f(ny - 3.4)} Q ${f(nx)} ${f(ny + nDrop - 3.8)} ${f(nHW)} ${f(ny - 3.4)} Q ${f(nHW + 1.5)} ${f(ny + 1.6)} ${f(nHW)} ${f(ny + 4.0)} Q ${f(nx)} ${f(ny + nDrop + 4.0)} ${f(-nHW)} ${f(ny + 4.0)} Q ${f(-nHW - 1.5)} ${f(ny + 1.6)} ${f(-nHW)} ${f(ny - 3.4)} Z" fill="${neckwear}" stroke="${ink}" stroke-width="${f(sw * 0.8)}"/>` +
            (isFront
              ? `<path d="M ${f(nx - 4.4)} ${f(ny + nDrop + 2.2)} L ${f(nx + 4.4)} ${f(ny + nDrop + 2.2)} L ${f(nx + 2.2)} ${f(ny + nDrop + 16.5)} L ${f(nx)} ${f(ny + nDrop + 19.5)} L ${f(nx - 2.2)} ${f(ny + nDrop + 16.5)} Z" fill="${shadeHex(neckwear, -6)}" stroke="${ink}" stroke-width="${f(sw * 0.72)}"/>`
              : '') +
            `</g>`
        );
      }

      out.push(
        wrap(
          'L07',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">${parts.join('')}</g>`
        )
      );
    } else if (
      id === 'L08' &&
      isFront &&
      (wardrobe.faceStyle !== 'none' || facialHairStyle !== 'none' || faceDetailStyle !== 'none')
    ) {
      const l = frame.layers.L08;
      const deg = (l.rotation * 180) / Math.PI;
      const eyeSpread = clamp(
        bodyAdapt.eyeSpread / Math.max(0.75, proportions.headScale),
        10.2,
        15.2
      );
      const leftEyeX = -eyeSpread * 0.94;
      const rightEyeX = eyeSpread * 0.92;
      const expr = frame.expression;

      if (!expr.liveFaceEnabled) {
        out.push(
          wrap(
            'L08',
            `<g transform="translate(${f(l.x)} ${f(l.y)}) rotate(${f(deg)}) scale(${f(l.scaleX)} ${f(l.scaleY)})">
              <ellipse cx="${f(leftEyeX - 5)}" cy="6.5" rx="6.2" ry="3.8" fill="#E58A7A" opacity="0.56"/>
              <ellipse cx="${f(rightEyeX + 4.5)}" cy="6.5" rx="6.2" ry="3.8" fill="#E58A7A" opacity="0.56"/>
              <ellipse cx="${f(leftEyeX)}" cy="-0.5" rx="3.2" ry="4.1" fill="${ink}"/>
              <ellipse cx="${f(rightEyeX)}" cy="-0.5" rx="3.2" ry="4.1" fill="${ink}"/>
              <path d="M -3.8 5.6 Q 1 10.2 5.8 5.6" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
            </g>`
          )
        );
      } else {
        const faceParts: string[] = [];
        const blushOp = Math.min(0.88, Math.max(0, expr.blushIntensity * 0.56));
        const cheekLift = Math.max(-0.3, Math.min(1, expr.cheekPuff));
        const blushY = 6.2 - cheekLift * 2.0;
        const blushRx = 5.8 + expr.blushIntensity * 1.15 + Math.max(0, cheekLift) * 0.9;
        const blushRy = 3.5 + expr.blushIntensity * 0.55 + Math.max(0, cheekLift) * 0.55;
        if (blushOp > 0.02) {
          const blushHex = isGrey ? '#A5ADB5' : '#E58A7A';
          faceParts.push(
            `<ellipse cx="${f(leftEyeX - 4.8)}" cy="${f(blushY)}" rx="${f(blushRx)}" ry="${f(blushRy)}" fill="${blushHex}" opacity="${f(blushOp)}"/>`,
            `<ellipse cx="${f(rightEyeX + 4.3)}" cy="${f(blushY)}" rx="${f(blushRx)}" ry="${f(blushRy)}" fill="${blushHex}" opacity="${f(blushOp)}"/>`
          );
        }
        if (cheekLift > 0.35) {
          const arcOp = (cheekLift - 0.35) * 0.5;
          faceParts.push(
            `<path d="M ${f(leftEyeX - 6.8)} ${f(blushY - 0.6)} Q ${f(leftEyeX - 3.6)} ${f(blushY - 3.2)} ${f(leftEyeX - 0.8)} ${f(blushY - 0.4)}" fill="none" stroke="${shadeHex(wool, -34)}" stroke-width="1.35" stroke-linecap="round" opacity="${f(arcOp)}"/>`,
            `<path d="M ${f(rightEyeX + 0.6)} ${f(blushY - 0.4)} Q ${f(rightEyeX + 3.4)} ${f(blushY - 3.2)} ${f(rightEyeX + 6.4)} ${f(blushY - 0.6)}" fill="none" stroke="${shadeHex(wool, -34)}" stroke-width="1.35" stroke-linecap="round" opacity="${f(arcOp)}"/>`
          );
        }

        // Parametric Eyes (10 shapes)
        const drawEyeSvg = (ex: number, open: number, sideSign: -1 | 1) => {
          const ey = -0.6;
          const gx = expr.gazeX * 2.15;
          const gy = expr.gazeY * 1.55;
          if (expr.eyeShape === 'happy_arc') {
            return `<path d="M ${f(ex - 4.6)} ${f(ey + 1.4)} Q ${f(ex)} ${f(ey - 4.5)} ${f(ex + 4.6)} ${f(ey + 1.4)}" fill="none" stroke="${ink}" stroke-width="2.35" stroke-linecap="round"/>`;
          }
          if (expr.eyeShape === 'tight_squeeze') {
            const dir = -sideSign;
            return `<path d="M ${f(ex - dir * 3.2)} ${f(ey - 2.9)} Q ${f(ex + dir * 0.4)} ${f(ey - 1.2)} ${f(ex + dir * 2.8)} ${f(ey)} Q ${f(ex + dir * 0.4)} ${f(ey + 1.2)} ${f(ex - dir * 3.2)} ${f(ey + 2.9)}" fill="none" stroke="${ink}" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"/>`;
          }
          if (expr.eyeShape === 'heart') {
            const hx = ex + gx * 0.55;
            const hy = ey + gy * 0.55;
            const sz = 4.4 * clamp(expr.pupilScale, 0.82, 1.22);
            return `<path d="M ${f(hx)} ${f(hy + sz * 0.8)} C ${f(hx - sz * 1.15)} ${f(hy + sz * 0.14)} ${f(hx - sz * 1.15)} ${f(hy - sz * 0.85)} ${f(hx - sz * 0.5)} ${f(hy - sz * 0.85)} C ${f(hx - sz * 0.14)} ${f(hy - sz * 0.85)} ${f(hx)} ${f(hy - sz * 0.45)} ${f(hx)} ${f(hy - sz * 0.32)} C ${f(hx)} ${f(hy - sz * 0.45)} ${f(hx + sz * 0.14)} ${f(hy - sz * 0.85)} ${f(hx + sz * 0.5)} ${f(hy - sz * 0.85)} C ${f(hx + sz * 1.15)} ${f(hy - sz * 0.85)} ${f(hx + sz * 1.15)} ${f(hy + sz * 0.14)} ${f(hx)} ${f(hy + sz * 0.8)} Z" fill="${isGrey ? '#687178' : '#E25A68'}" stroke="${ink}" stroke-width="1.35"/><circle cx="${f(hx - sz * 0.34)}" cy="${f(hy - sz * 0.26)}" r="1.0" fill="#FFFDF8"/>`;
          }
          if (open <= 0.14) {
            return `<path d="M ${f(ex - 4.2)} ${f(ey + 0.5)} Q ${f(ex)} ${f(ey + 2.6)} ${f(ex + 4.2)} ${f(ey + 0.5)}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linecap="round"/>`;
          }
          if (expr.eyeShape === 'sparkle') {
            const r = 4.6 * expr.pupilScale;
            return `<path d="M ${f(ex + gx)} ${f(ey + gy - r)} L ${f(ex + gx + r * 0.34)} ${f(ey + gy - r * 0.34)} L ${f(ex + gx + r)} ${f(ey + gy)} L ${f(ex + gx + r * 0.34)} ${f(ey + gy + r * 0.34)} L ${f(ex + gx)} ${f(ey + gy + r)} L ${f(ex + gx - r * 0.34)} ${f(ey + gy + r * 0.34)} L ${f(ex + gx - r)} ${f(ey + gy)} L ${f(ex + gx - r * 0.34)} ${f(ey + gy - r * 0.34)} Z" fill="${ink}"/><circle cx="${f(ex + gx - 1.2)}" cy="${f(ey + gy - 1.2)}" r="1.2" fill="#FFFDF8"/>`;
          }
          if (expr.eyeShape === 'dizzy') {
            return `<circle cx="${f(ex)}" cy="${f(ey)}" r="3.6" fill="none" stroke="${ink}" stroke-width="1.65"/><circle cx="${f(ex)}" cy="${f(ey)}" r="1.3" fill="${ink}"/>`;
          }
          if (expr.eyeShape === 'wide') {
            const rx = 4.2 * Math.min(1.15, expr.pupilScale);
            const ry = 4.8 * Math.min(1.22, open);
            return `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(rx)}" ry="${f(ry)}" fill="#FFFDF8" stroke="${ink}" stroke-width="1.75"/><circle cx="${f(ex + gx * 0.8)}" cy="${f(ey + gy * 0.8)}" r="${f(2.1 * expr.pupilScale)}" fill="${ink}"/><circle cx="${f(ex + gx * 0.8 - 0.85)}" cy="${f(ey + gy * 0.8 - 0.9)}" r="0.82" fill="#FFFDF8"/>`;
          }
          const isTeary = expr.eyeShape === 'teary_gloss';
          const isSideGlint = expr.eyeShape === 'side_glint';
          const rx = (isTeary ? 3.8 : 3.25) * Math.min(1.15, Math.max(0.75, expr.pupilScale));
          const ry = Math.max(
            0.95,
            (isTeary ? 4.4 : isSideGlint ? 3.3 : 4.15) *
              Math.min(1.25, open) *
              (expr.eyeShape === 'soft_droop' ? 0.78 : 1) *
              (1 - expr.eyeSquint * 0.35)
          );
          const effMoist = isTeary ? Math.max(0.75, expr.eyeMoisture) : expr.eyeMoisture;
          const moisture =
            effMoist > 0.14
              ? `<path d="M ${f(ex - rx * 0.85)} ${f(ey + ry * 0.72)} Q ${f(ex)} ${f(ey + ry * 1.15)} ${f(ex + rx * 0.85)} ${f(ey + ry * 0.72)}" fill="none" stroke="#E8F9FC" stroke-width="1.4" stroke-linecap="round" opacity="${f(Math.min(0.88, effMoist))}"/>`
              : '';
          const lidLine =
            open < 0.82 || expr.eyeShape === 'soft_droop' || isSideGlint
              ? `<line x1="${f(ex - rx - 1.2)}" y1="${f(ey - ry + 0.4)}" x2="${f(ex + rx + 1.2)}" y2="${f(ey - ry + 0.4)}" stroke="${ink}" stroke-width="1.85" stroke-linecap="round"/>`
              : '';
          return `<ellipse cx="${f(ex + gx)}" cy="${f(ey + gy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${ink}"/><circle cx="${f(ex + gx - 1.0)}" cy="${f(ey + gy - 1.2)}" r="${f(1.0 + effMoist * 0.35)}" fill="#FFFDF8" opacity="0.92"/>${moisture}${lidLine}`;
        };
        faceParts.push(
          drawEyeSvg(leftEyeX, expr.eyeOpenLeft, -1),
          drawEyeSvg(rightEyeX, expr.eyeOpenRight, 1)
        );

        // Independent Brows + Furrow Knit (clamped safely below front bangs)
        const drawBrowSvg = (bx: number, side: -1 | 1, height: number, tilt: number) => {
          const baseY = Math.max(bodyAdapt.browSafeMinY, -7.2 - height * 3.1);
          const innerX = bx - side * 3.8;
          const outerX = bx + side * 4.2;
          const innerY = baseY + tilt * 2.2;
          const outerY = baseY - tilt * 1.6;
          const midY = (innerY + outerY) * 0.5 - (1 - Math.abs(tilt) * 0.5) * 1.0;
          return `<path d="M ${f(innerX)} ${f(innerY)} Q ${f(bx)} ${f(midY)} ${f(outerX)} ${f(outerY)}" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>`;
        };
        faceParts.push(
          drawBrowSvg(leftEyeX, -1, expr.browLeftHeight, expr.browLeftTilt),
          drawBrowSvg(rightEyeX, 1, expr.browRightHeight, expr.browRightTilt)
        );
        if (expr.browFurrow > 0.2) {
          const fOp = Math.min(0.65, expr.browFurrow * 0.7);
          const fy = Math.max(bodyAdapt.browSafeMinY + 1.4, -6.2 - ((expr.browLeftHeight + expr.browRightHeight) * 0.5) * 2.2);
          faceParts.push(
            `<path d="M -2.1 ${f(fy - 1.4)} Q -1.5 ${f(fy + 0.2)} -2.0 ${f(fy + 1.6)}" fill="none" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" opacity="${f(fOp)}"/>`,
            `<path d="M 2.1 ${f(fy - 1.4)} Q 1.5 ${f(fy + 0.2)} 2.0 ${f(fy + 1.6)}" fill="none" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" opacity="${f(fOp)}"/>`
          );
        }

        // Parametric Mouth (all 10 shapes + open/skew/pucker)
        const my = 6.2;
        const puckerScale = 1 - Math.max(0, Math.min(1, expr.mouthPucker)) * 0.42;
        const halfW = 5.4 * expr.mouthWidth * puckerScale;
        const curve = expr.mouthCurve * 4.8;
        const skew = expr.mouthSkew * 2.6;
        const openH = expr.mouthOpen * 7.2;
        if (expr.mouthShape === 'o_sip') {
          faceParts.push(
            `<ellipse cx="0.6" cy="${f(my + 0.6)}" rx="${f(Math.max(2.2, halfW * 0.56))}" ry="${f(Math.max(2.6, 3.0 + openH * 0.58))}" fill="#7A3634" stroke="${ink}" stroke-width="2.0"/>`
          );
        } else if (expr.mouthShape === 'whistle') {
          faceParts.push(
            `<ellipse cx="1.0" cy="${f(my + 0.4)}" rx="2.1" ry="2.2" fill="#7A3634" stroke="${ink}" stroke-width="1.9"/>`
          );
        } else if (expr.mouthShape === 'yawn') {
          faceParts.push(
            `<ellipse cx="0.6" cy="${f(my + 1.2)}" rx="${f(Math.max(2.8, halfW * 0.72))}" ry="${f(Math.max(3.8, 3.8 + openH * 0.68))}" fill="#7A3634" stroke="${ink}" stroke-width="2.0"/>`
          );
        } else if (expr.mouthShape === 'beaming_d') {
          const dW = Math.max(4.6, halfW * 1.12);
          const dH = Math.max(3.8, 3.6 + openH * 0.65);
          faceParts.push(
            `<path d="M ${f(-dW)} ${f(my - 1.2)} Q 0 ${f(my - 0.4)} ${f(dW)} ${f(my - 1.2)} C ${f(dW * 0.9)} ${f(my + dH)} ${f(-dW * 0.9)} ${f(my + dH)} ${f(-dW)} ${f(my - 1.2)} Z" fill="#7E3530" stroke="${ink}" stroke-width="2.0" stroke-linejoin="round"/>`
          );
        } else if (expr.mouthShape === 'gritted') {
          const gW = Math.max(4.4, halfW * 1.05);
          const gH = Math.max(2.6, 2.4 + openH * 0.35);
          faceParts.push(
            `<rect x="${f(-gW)}" y="${f(my - gH * 0.45)}" width="${f(gW * 2)}" height="${f(gH)}" rx="${f(gH * 0.42)}" fill="#FFFBF4" stroke="${ink}" stroke-width="1.85"/>` +
              `<line x1="${f(-gW + 1.4)}" y1="${f(my + 0.1)}" x2="${f(gW - 1.4)}" y2="${f(my + 0.1)}" stroke="${ink}" stroke-width="1.05"/>`
          );
        } else if (expr.mouthShape === 'cat') {
          faceParts.push(
            `<path d="M ${f(-halfW)} ${f(my - 0.6)} Q ${f(-halfW * 0.45)} ${f(my + 3.4)} 0 ${f(my + 0.6)} Q ${f(halfW * 0.45)} ${f(my + 3.4)} ${f(halfW)} ${f(my - 0.6)}" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`
          );
        } else if (expr.mouthShape === 'wavy') {
          faceParts.push(
            `<path d="M ${f(-halfW)} ${f(my + 1.0)} Q ${f(-halfW * 0.5)} ${f(my - 1.6)} 0 ${f(my + 0.8)} Q ${f(halfW * 0.5)} ${f(my + 3.0)} ${f(halfW)} ${f(my + 0.4)}" fill="none" stroke="${ink}" stroke-width="2.05" stroke-linecap="round"/>`
          );
        } else if (expr.mouthShape === 'flat') {
          faceParts.push(
            `<line x1="${f(-halfW * 0.85)}" y1="${f(my + 0.8 - skew * 0.4)}" x2="${f(halfW * 0.85)}" y2="${f(my + 0.8 + skew * 0.4)}" stroke="${ink}" stroke-width="2.15" stroke-linecap="round"/>`
          );
        } else if (expr.mouthShape === 'tongue') {
          faceParts.push(
            `<path d="M ${f(-halfW)} ${f(my - skew * 0.4)} Q 0 ${f(my + Math.max(2.2, curve))} ${f(halfW)} ${f(my + skew * 0.4)}" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>` +
              `<path d="M -2.2 ${f(my + 1.8)} Q 0.4 ${f(my + 6.5)} 3.2 ${f(my + 1.8)} Z" fill="#E37773" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>`
          );
        } else if (expr.mouthOpen > 0.24) {
          faceParts.push(
            `<path d="M ${f(-halfW)} ${f(my - 0.8 - skew * 0.4)} Q 0 ${f(my - 1.2 + curve * 0.2)} ${f(halfW)} ${f(my - 0.8 + skew * 0.4)} Q ${f(halfW * 0.6)} ${f(my + 3.5 + openH)} 0 ${f(my + 3.8 + openH)} Q ${f(-halfW * 0.6)} ${f(my + 3.5 + openH)} ${f(-halfW)} ${f(my - 0.8 - skew * 0.4)} Z" fill="#8C3A39" stroke="${ink}" stroke-width="2.0" stroke-linejoin="round"/>`
          );
        } else {
          faceParts.push(
            `<path d="M ${f(-halfW)} ${f(my - skew * 0.55)} Q 0 ${f(my + curve)} ${f(halfW)} ${f(my + skew * 0.55)}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linecap="round"/>`
          );
        }

        // Diegetic Micro-Tell SVG badge (all 14 tells)
        if (expr.tellId !== 'none') {
          let tellSvg = '';
          if (expr.tellId === 'heart_pop') {
            tellSvg = `<path d="M 24 -12 C 24 -15.5 19.5 -16 19.5 -12.5 C 19.5 -9.5 24 -7 24 -5.5 C 24 -7 28.5 -9.5 28.5 -12.5 C 28.5 -16 24 -15.5 24 -12 Z" fill="#E36E6A" stroke="${ink}" stroke-width="1.35"/>`;
          } else if (expr.tellId === 'sparkle') {
            tellSvg = `<path d="M 24 -17 L 25.8 -12.8 L 30 -11 L 25.8 -9.2 L 24 -5 L 22.2 -9.2 L 18 -11 L 22.2 -12.8 Z" fill="#F2C864" stroke="${ink}" stroke-width="1.2"/>`;
          } else if (expr.tellId === 'sweat_drop') {
            tellSvg = `<path d="M 22 -14 C 25 -10 26.2 -7 22 -5.5 C 17.8 -7 19 -10 22 -14 Z" fill="#8FD6EA" stroke="${ink}" stroke-width="1.35"/>`;
          } else if (expr.tellId === 'question_mark') {
            tellSvg = `<text x="23" y="-6" fill="#E9B85B" stroke="${ink}" stroke-width="0.7" font-family="sans-serif" font-weight="800" font-size="14">?</text>`;
          } else if (expr.tellId === 'exclamation') {
            tellSvg = `<text x="23" y="-6" fill="#FF8A72" stroke="${ink}" stroke-width="0.7" font-family="sans-serif" font-weight="800" font-size="15">!</text>`;
          } else if (expr.tellId === 'lightbulb') {
            tellSvg = `<circle cx="25" cy="-12" r="4.8" fill="#FFE478" stroke="${ink}" stroke-width="1.3"/><rect x="23" y="-7.2" width="4" height="2.8" rx="1" fill="#C89E72" stroke="${ink}" stroke-width="1.1"/>`;
          } else if (expr.tellId === 'flower_bloom') {
            tellSvg = `<circle cx="25" cy="-12" r="4.5" fill="#F9C4CC" stroke="${ink}" stroke-width="1.2"/><circle cx="25" cy="-12" r="1.8" fill="#FFF4C8"/>`;
          } else if (expr.tellId === 'gloom_lines') {
            tellSvg = `<line x1="21" y1="-16" x2="21" y2="-3" stroke="#607292" stroke-width="1.8" stroke-linecap="round"/><line x1="25" y1="-14" x2="25" y2="-1" stroke="#607292" stroke-width="1.8" stroke-linecap="round"/><line x1="29" y1="-15" x2="29" y2="-4" stroke="#607292" stroke-width="1.8" stroke-linecap="round"/>`;
          } else if (expr.tellId === 'music_note') {
            tellSvg = `<text x="22" y="-6" fill="#6FD1C2" stroke="${ink}" stroke-width="0.6" font-family="sans-serif" font-weight="800" font-size="14">♪</text>`;
          } else if (expr.tellId === 'sleep_zzz') {
            tellSvg = `<text x="21" y="-8" fill="#A6B7D4" font-family="sans-serif" font-weight="700" font-size="11">Z</text><text x="27" y="-14" fill="#A6B7D4" font-family="sans-serif" font-weight="700" font-size="8.5">z</text>`;
          } else if (expr.tellId === 'anger_vein') {
            tellSvg = `<path d="M 20 -14 Q 22 -12 20 -10 M 26 -14 Q 24 -12 26 -10 M 21 -15 Q 23 -13 25 -15 M 21 -9 Q 23 -11 25 -9" fill="none" stroke="#DC5345" stroke-width="1.8" stroke-linecap="round"/>`;
          } else if (expr.tellId === 'sigh_cloud' || expr.tellId === 'steam_puff') {
            tellSvg = `<path d="M 15 8 Q 20 6 23 9 Q 26 11 29 9" fill="none" stroke="#E4EEF0" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>`;
          }
          if (tellSvg) {
            faceParts.push(`<g data-tell="${expr.tellId}">${tellSvg}</g>`);
          }
        }

        if (faceDetailStyle !== 'none') {
          faceParts.push(
            `<g data-face-detail="${faceDetailStyle}">` +
              `<circle cx="${f(leftEyeX - 5.5)}" cy="4.2" r="1.2" fill="${faceDetail}"/>` +
              `<circle cx="${f(leftEyeX - 2.2)}" cy="6.6" r="1.05" fill="${faceDetail}"/>` +
              `<circle cx="${f(rightEyeX + 4.8)}" cy="4.2" r="1.2" fill="${faceDetail}"/>` +
              `<circle cx="${f(rightEyeX + 1.8)}" cy="6.6" r="1.05" fill="${faceDetail}"/>` +
              `</g>`
          );
        }
        if (facialHairStyle !== 'none') {
          faceParts.push(
            `<g data-facial-hair="${facialHairStyle}">` +
              `<path d="M -11 10.5 Q 0 18.5 11 10.5 Q 10.5 23.5 0 26.5 Q -10.5 23.5 -11 10.5 Z" fill="${facialHair}" stroke="${ink}" stroke-width="${f(sw * 0.78)}" stroke-linejoin="round"/>` +
              `<path d="M 0 3.2 C -5.5 0.5 -12.5 4.2 -11.5 7.4 Q -5.0 6.8 0 4.6 Q 5.0 6.8 11.5 7.4 C 12.5 4.2 5.5 0.5 0 3.2 Z" fill="${shadeHex(facialHair, 8)}" stroke="${ink}" stroke-width="${f(sw * 0.72)}" stroke-linejoin="round"/>` +
              `</g>`
          );
        }

        out.push(
          wrap(
            'L08',
            `<g transform="translate(${f(l.x)} ${f(l.y)}) rotate(${f(deg)}) scale(${f(l.scaleX)} ${f(l.scaleY)})">${faceParts.join('')}</g>`
          )
        );
      }
    } else if (
      id === 'L09' &&
      isFront &&
      (wardrobe.hairFrontStyle !== 'none' || hairSideStyle !== 'none' || hairExtensionStyle !== 'none')
    ) {
      const hasHat = hairRig.hasHat;
      const topY = hairRig.anchors.scalpTopY;
      const edgeY = hairRig.anchors.browEdgeY;
      const domeW =
        getCapsuleHalfWidthAtY(m, edgeY + 2) +
        (hasHat ? 1.8 : 3.2) +
        hairRig.hatFit.hairWidthDelta * 0.4;
      const px = frame.faceParallaxX * 0.45;
      const partShiftX = hairRig.anchors.partX;
      const scalpBridgeSvg = buildUnifiedScalpBridgeSvg(hairRig, hair, ink, sw, shadeHex);
      const extSvg = buildHairExtensionsSvg(
        hairExtensionStyle,
        m,
        hair,
        hairAccent,
        ink,
        sw,
        true,
        hasHat,
        frame.faceParallaxX,
        frame.faceParallaxY,
        hairRig
      );
      const sideSvg = buildHairSideLocksSvg(
        hairSideStyle,
        m,
        hair,
        hairAccent,
        ink,
        sw,
        true,
        hasHat,
        frame.faceParallaxX,
        frame.faceParallaxY,
        hairRig
      );
      let hairFrontSvg = '';
      if (wardrobe.hairFrontStyle === 'tuft_curl') {
        const cyOff = hasHat ? 7.0 : -2.5;
        const tx = 5.5 + px * 0.8;
        hairFrontSvg = `<path d="M ${f(-11 + tx)} ${f(topY + 20 + cyOff)} Q ${f(-5.5 + tx)} ${f(topY + 3 + cyOff)} ${f(6.5 + tx)} ${f(topY + 6.5 + cyOff)} Q ${f(16.5 + tx)} ${f(topY + 10.5 + cyOff)} ${f(11.5 + tx)} ${f(topY + 21 + cyOff)} Q ${f(5 + tx)} ${f(topY + 17.5 + cyOff)} ${f(-0.5 + tx)} ${f(topY + 23.5 + cyOff)} Q ${f(-7.5 + tx)} ${f(topY + 22.5 + cyOff)} ${f(-11 + tx)} ${f(topY + 20 + cyOff)} Z" fill="${hair}" stroke="${ink}" stroke-width="${f(sw * 0.92)}" stroke-linejoin="round"/>`;
      } else if (wardrobe.hairFrontStyle !== 'none') {
        const bottomEdge =
          wardrobe.hairFrontStyle === 'parted_fringe'
            ? `Q ${f(domeW * 0.96)} ${f(edgeY + 12.8)} ${f(domeW * 0.80)} ${f(edgeY + 5.8)} Q ${f(domeW * 0.62)} ${f(edgeY + 1.6)} ${f(domeW * 0.42)} ${f(edgeY + 1.2)} Q ${f(partShiftX + 8.5)} ${f(edgeY - 1.8)} ${f(partShiftX)} ${f(edgeY - 6.0)} Q ${f(partShiftX - 8.5)} ${f(edgeY - 1.8)} ${f(-domeW * 0.42)} ${f(edgeY + 1.4)} Q ${f(-domeW * 0.62)} ${f(edgeY + 1.8)} ${f(-domeW * 0.80)} ${f(edgeY + 6.2)} Q ${f(-domeW * 0.96)} ${f(edgeY + 13.0)} ${f(-domeW - 0.6)} ${f(edgeY + 14.2)}`
            : wardrobe.hairFrontStyle === 'swoop_bangs'
              ? `Q ${f(domeW * 0.8)} ${f(edgeY + 7)} ${f(domeW * 0.7)} ${f(edgeY + 1.0)} Q ${f(domeW * 0.44)} ${f(edgeY + 5.8)} ${f(partShiftX + 6.5)} ${f(edgeY + 2.8)} Q ${f(partShiftX + 1.0)} ${f(edgeY - 3.6)} ${f(partShiftX - 3.5)} ${f(edgeY + 3.0)} Q ${f(-domeW * 0.34)} ${f(edgeY + 4.8)} ${f(-domeW * 0.62)} ${f(edgeY + 0.5)} Q ${f(-domeW * 0.78)} ${f(edgeY + 6.5)} ${f(-domeW - 0.6)} ${f(edgeY + 14.5)}`
              : `Q ${f(domeW * 0.8)} ${f(edgeY + 7.5)} ${f(domeW * 0.7)} ${f(edgeY + 0.6)} Q ${f(domeW * 0.5)} ${f(edgeY + 4.2)} ${f(domeW * 0.28)} ${f(edgeY + 0.2)} Q ${f(partShiftX + 1.0)} ${f(edgeY + 4.4)} ${f(-domeW * 0.14)} ${f(edgeY - 0.8)} Q ${f(-domeW * 0.38)} ${f(edgeY + 4.2)} ${f(-domeW * 0.64)} ${f(edgeY + 0.4)} Q ${f(-domeW * 0.82)} ${f(edgeY + 7.5)} ${f(-domeW - 0.6)} ${f(edgeY + 14.5)}`;
        hairFrontSvg = `<path d="M ${f(-domeW - 0.6)} ${f(edgeY + 14.5)} C ${f(-domeW - 1.2)} ${f(topY + 15)} ${f(-m.topHalfW * 0.72)} ${f(topY)} 0 ${f(topY)} C ${f(m.topHalfW * 0.72)} ${f(topY)} ${f(domeW + 1.2)} ${f(topY + 15)} ${f(domeW + 0.6)} ${f(edgeY + 14.5)} ${bottomEdge} Z" fill="${hair}" stroke="${ink}" stroke-width="${f(sw * 0.92)}" stroke-linejoin="round"/>`;
      }
      out.push(
        wrap(
          'L09',
          `<g transform="${skullTransform}">${scalpBridgeSvg}${extSvg}${sideSvg}${hairFrontSvg}</g>`
        )
      );
    } else if (
      id === 'L10' &&
      (wardrobe.hatStyle !== 'none' || hairAccessoryStyle !== 'none' || (!isFront && hairExtensionStyle !== 'none'))
    ) {
      const crown = frame.nodes.crownAnchor;
      const deg = ((crown.rotation - frame.waddleRollRad * 0.04) * 180) / Math.PI;
      const hasHat = hairRig.hasHat;
      const rearExtSvg = !isFront
        ? `<g transform="${skullTransform}">${buildHairExtensionsSvg(hairExtensionStyle, m, hair, hairAccent, ink, sw, false, hasHat, frame.faceParallaxX, frame.faceParallaxY, hairRig)}</g>`
        : '';
      let hatSvg = '';
      if (hasHat) {
        const w = (getCapsuleHalfWidthAtY(m, m.crownLocalY + 20) + 2.8) * 1.01;
        const cuffDrop = isFront ? 11.5 : -3.5;
        const crownBiasX = isFront ? 5.5 : -10.0;
        const apexX = isFront ? 0 : -4.2;
        const isVisorHat = wardrobe.hatStyle === 'newsboy_cap' || wardrobe.hatStyle === 'barista_visor';
        const rearPeekBill =
          !isFront && isVisorHat
            ? `<path d="M ${f(w * 0.68)} 6.4 Q ${f(w * 1.33)} 3.8 ${f(w * 1.25)} -3.0 Q ${f(w * 1.01)} -0.5 ${f(w * 0.68)} 2.1 Z" fill="${shadeHex(hat, -18)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
            : '';
        const pomSvg =
          wardrobe.hatStyle === 'pom_beanie'
            ? `<circle cx="${f(isFront ? -4.5 : -6.8)}" cy="-27.5" r="11.2" fill="${hat}" stroke="${ink}" stroke-width="${f(sw)}"/>`
            : '';
        const cuffTopY = isFront ? 0.5 : 3.5;
        const cuffBotY = isFront ? 11.5 : 13.0;
        const cuffSvg =
          wardrobe.hatStyle === 'pom_beanie'
            ? `<path d="M ${f(-w * 1.03)} ${f(cuffTopY)} Q ${f(crownBiasX)} ${f(cuffDrop - 6.0)} ${f(w * 1.03)} ${f(cuffTopY)} Q ${f(w * 1.07)} ${f((cuffTopY + cuffBotY) * 0.5)} ${f(w * 0.96)} ${f(cuffBotY)} Q ${f(crownBiasX)} ${f(cuffDrop + 6.5)} ${f(-w * 0.96)} ${f(cuffBotY)} Q ${f(-w * 1.07)} ${f((cuffTopY + cuffBotY) * 0.5)} ${f(-w * 1.03)} ${f(cuffTopY)} Z" fill="${shadeHex(hat, 8)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
            : isFront && isVisorHat
              ? `<path d="M ${f(-w * 0.4 + crownBiasX * 0.38)} 7.0 Q ${f(w * 0.36 + crownBiasX * 0.5)} ${f(cuffDrop + 12.2)} ${f(w * 1.13)} 7.9 Q ${f(w * 0.53 + crownBiasX * 0.4)} ${f(cuffDrop + 1.5)} ${f(-w * 0.4 + crownBiasX * 0.38)} 7.0 Z" fill="${shadeHex(hat, -14)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
              : !isFront && isVisorHat
                ? `<rect x="${f(crownBiasX * 0.9 - 12)}" y="-0.5" width="24" height="5.2" rx="2.6" fill="${shadeHex(hat, -16)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
                : '';
        hatSvg = `<g transform="translate(${f(crown.x)} ${f(crown.y + 8 + hairRig.hatFit.hatLiftY)}) rotate(${f(deg)}) scale(${f(crown.scaleX)} ${f(crown.scaleY)})">${rearPeekBill}${pomSvg}<path d="M ${f(-w * 0.96)} 5.5 C ${f(-w * 0.96 + apexX * 0.25)} -23 ${f(w * 0.96 + apexX * 0.45)} -23 ${f(w * 0.96)} 5.5 Q ${f(crownBiasX * 0.9)} ${f(cuffDrop + 2)} ${f(-w * 0.96)} 5.5 Z" fill="${hat}" stroke="${ink}" stroke-width="${f(sw)}"/>${cuffSvg}</g>`;
      }
      const accSvg =
        hairAccessoryStyle !== 'none'
          ? `<g transform="${skullTransform}">${buildHairAccessorySvg(hairAccessoryStyle, m, hairAccessory, ink, sw, isFront, hasHat, frame.faceParallaxX, frame.faceParallaxY, isGrey, hairRig)}</g>`
          : '';
      out.push(wrap('L10', `${rearExtSvg}${hatSvg}${accSvg}`));
    } else if (id === 'L11') {
      const l = frame.layers.L11;
      out.push(wrap('L11', armSvg(l.x, l.y, l.rotation, false, frame.nearElbowBendRad, false, isSeamlessUnclad)));
    } else if (id === 'L12' && wardrobe.mainPropStyle !== 'none') {
      const l = frame.layers.L12;
      const deg = (l.rotation * 180) / Math.PI;
      out.push(
        wrap(
          'L12',
          `<g transform="translate(${f(l.x + physics.propSocketX * 0)} ${f(l.y)}) rotate(${f(deg)})">
            <rect x="-9" y="-10" width="18" height="19" rx="4" fill="#F6EEE2" stroke="${ink}" stroke-width="${f(sw)}"/>
            <ellipse cx="0" cy="-9.5" rx="7.5" ry="2.5" fill="#7A4C31" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>
          </g>`
        )
      );
    }
  }

  if (showRig) {
    const n = frame.nodes;
    const farSh = frame.layers.L04;
    const nearSh = frame.layers.L11;
    const a = frame.orientationArrow;
    const adx = a.tipX - a.originX;
    const ady = a.tipY - a.originY;
    const alen = Math.hypot(adx, ady) || 1;
    const aux = adx / alen;
    const auy = ady / alen;
    const apx = -auy;
    const apy = aux;
    const shaftEnd = Math.max(4, alen - 8.5);
    const arrowPoly =
      `${f(a.originX + apx * 2.1)},${f(a.originY + apy * 2.1)} ` +
      `${f(a.originX + aux * shaftEnd + apx * 2.1)},${f(a.originY + auy * shaftEnd + apy * 2.1)} ` +
      `${f(a.originX + aux * shaftEnd + apx * 5.4)},${f(a.originY + auy * shaftEnd + apy * 5.4)} ` +
      `${f(a.tipX)},${f(a.tipY)} ` +
      `${f(a.originX + aux * shaftEnd - apx * 5.4)},${f(a.originY + auy * shaftEnd - apy * 5.4)} ` +
      `${f(a.originX + aux * shaftEnd - apx * 2.1)},${f(a.originY + auy * shaftEnd - apy * 2.1)} ` +
      `${f(a.originX - apx * 2.1)},${f(a.originY - apy * 2.1)}`;
    const cy = n.bodyCom.y;
    const cx = n.bodyCom.x;
    const ySpringSvg =
      `<path d="M ${f(cx - 12)} ${f(cy - 6)} Q ${f(cx - 16)} ${f(cy)} ${f(cx - 12)} ${f(cy + 6)} ` +
      `M ${f(cx + 12)} ${f(cy - 6)} Q ${f(cx + 16)} ${f(cy)} ${f(cx + 12)} ${f(cy + 6)}" ` +
      `fill="none" stroke="#5FD1C4" stroke-width="1.6" opacity="0.72"/>`;
    out.push(
      `<g data-overlay="skeleton" stroke-linecap="round">
        <line x1="${f(n.pelvisCenter.x)}" y1="${f(n.pelvisCenter.y)}" x2="${f(n.root.x)}" y2="${f(n.root.y)}" stroke="#5FD1C4" stroke-width="1.6" stroke-dasharray="3 3" opacity="0.45"/>
        <line x1="${f(n.pelvisCenter.x)}" y1="${f(n.pelvisCenter.y)}" x2="${f(n.farHip.x)}" y2="${f(n.farHip.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.pelvisCenter.x)}" y1="${f(n.pelvisCenter.y)}" x2="${f(n.nearHip.x)}" y2="${f(n.nearHip.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.farHip.x)}" y1="${f(n.farHip.y)}" x2="${f(n.farFoot.x)}" y2="${f(n.farFoot.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.nearHip.x)}" y1="${f(n.nearHip.y)}" x2="${f(n.nearFoot.x)}" y2="${f(n.nearFoot.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.pelvisCenter.x)}" y1="${f(n.pelvisCenter.y)}" x2="${f(n.bodyCom.x)}" y2="${f(n.bodyCom.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.bodyCom.x)}" y1="${f(n.bodyCom.y)}" x2="${f(n.chestCrossbar.x)}" y2="${f(n.chestCrossbar.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.chestCrossbar.x)}" y1="${f(n.chestCrossbar.y)}" x2="${f(n.neckJoint.x)}" y2="${f(n.neckJoint.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.neckJoint.x)}" y1="${f(n.neckJoint.y)}" x2="${f(n.headFace.x)}" y2="${f(n.headFace.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.headFace.x)}" y1="${f(n.headFace.y)}" x2="${f(n.crownAnchor.x)}" y2="${f(n.crownAnchor.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.chestCrossbar.x)}" y1="${f(n.chestCrossbar.y)}" x2="${f(farSh.x)}" y2="${f(farSh.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.chestCrossbar.x)}" y1="${f(n.chestCrossbar.y)}" x2="${f(nearSh.x)}" y2="${f(nearSh.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(farSh.x)}" y1="${f(farSh.y)}" x2="${f(n.farElbow.x)}" y2="${f(n.farElbow.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.farElbow.x)}" y1="${f(n.farElbow.y)}" x2="${f(n.farHand.x)}" y2="${f(n.farHand.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(nearSh.x)}" y1="${f(nearSh.y)}" x2="${f(n.nearElbow.x)}" y2="${f(n.nearElbow.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        <line x1="${f(n.nearElbow.x)}" y1="${f(n.nearElbow.y)}" x2="${f(n.nearHand.x)}" y2="${f(n.nearHand.y)}" stroke="#5FD1C4" stroke-width="2.2"/>
        ${ySpringSvg}
        <polygon points="${arrowPoly}" fill="#7DF0E2" stroke="#142628" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="${f(n.root.x)}" cy="${f(n.root.y)}" r="3.4" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.farFoot.x)}" cy="${f(n.farFoot.y)}" r="3.8" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.nearFoot.x)}" cy="${f(n.nearFoot.y)}" r="4.1" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.farHip.x)}" cy="${f(n.farHip.y)}" r="3.6" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.nearHip.x)}" cy="${f(n.nearHip.y)}" r="3.9" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.pelvisCenter.x)}" cy="${f(n.pelvisCenter.y)}" r="4.6" fill="#E8883C" stroke="#182426" stroke-width="1.5"/>
        <circle cx="${f(n.bodyCom.x)}" cy="${f(n.bodyCom.y)}" r="5" fill="#E8883C" stroke="#182426" stroke-width="1.5"/>
        <circle cx="${f(n.chestCrossbar.x)}" cy="${f(n.chestCrossbar.y)}" r="4.1" fill="#5FD1C4" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.neckJoint.x)}" cy="${f(n.neckJoint.y)}" r="9" fill="none" stroke="#E8883C" stroke-width="1.5" opacity="0.72"/>
        <circle cx="${f(n.neckJoint.x)}" cy="${f(n.neckJoint.y)}" r="4.3" fill="#E8883C" stroke="#182426" stroke-width="1.5"/>
        <circle cx="${f(farSh.x)}" cy="${f(farSh.y)}" r="3.8" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(nearSh.x)}" cy="${f(nearSh.y)}" r="4.1" fill="#E8883C" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.farElbow.x)}" cy="${f(n.farElbow.y)}" r="3.4" fill="#7DD4C8" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.nearElbow.x)}" cy="${f(n.nearElbow.y)}" r="3.6" fill="#7DD4C8" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.farHand.x)}" cy="${f(n.farHand.y)}" r="4.0" fill="#E3B261" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.nearHand.x)}" cy="${f(n.nearHand.y)}" r="4.3" fill="#E3B261" stroke="#182426" stroke-width="1.4"/>
        <circle cx="${f(n.headFace.x)}" cy="${f(n.headFace.y)}" r="4.8" fill="#E8883C" stroke="#182426" stroke-width="1.5"/>
        <circle cx="${f(n.crownAnchor.x)}" cy="${f(n.crownAnchor.y)}" r="3.9" fill="#E8883C" stroke="#182426" stroke-width="1.5"/>
      </g>`
    );
  }

  return out.join('\n');
}

/** Exports the active 4-way (or single-direction) Style 4 Capsule turnaround as standalone vector SVG */
export function renderStyle4VectorSvgSheet(params: {
  cw: number;
  ch: number;
  views: { dir: Direction4; cx: number; floorY: number; scale: number; frame: CapsuleEvaluatedFrame }[];
  preset: CapsuleRigPreset;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  showRig: boolean;
  lightingConfig?: PuppetStudioLightingConfig | null;
  renderContext?: PuppetRenderContext;
}): string {
  const {
    cw,
    ch,
    views,
    preset,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    showRig,
    lightingConfig,
    renderContext = 'world_3d',
  } = params;
  const shaderMode = lightingConfig?.shaderMode ?? 'ligne_claire';
  const groups = views
    .map((v) => {
      const meta = DIRECTION_META[v.dir];
      const mirror = meta.mirror ? -1 : 1;
      const body = renderPuppetSvgLayers(
        v.frame,
        preset,
        hiddenLayers,
        soloLayers,
        layerOpacity,
        showRig,
        lightingConfig
      );
      const rx = 56 * v.scale;
      const ry = 18 * v.scale;
      const hx = v.cx + meta.headingVec.x * rx * 1.24;
      const hy = v.floorY + meta.headingVec.y * ry * 1.32;
      const bx = v.cx + meta.headingVec.x * rx * 0.72;
      const by = v.floorY + meta.headingVec.y * ry * 0.76;
      const adx = hx - bx;
      const ady = hy - by;
      const alen = Math.hypot(adx, ady) || 1;
      const aux = adx / alen;
      const auy = ady / alen;
      const apx = -auy;
      const apy = aux;
      const headLen = Math.max(5.5, 6.8 * Math.min(1.2, v.scale));
      const headHalfW = Math.max(3.2, 4.0 * Math.min(1.2, v.scale));
      const chevronPts =
        `${f(hx)},${f(hy)} ` +
        `${f(hx - aux * headLen + apx * headHalfW)},${f(hy - auy * headLen + apy * headHalfW)} ` +
        `${f(hx - aux * headLen - apx * headHalfW)},${f(hy - auy * headLen - apy * headHalfW)}`;
      const angleName =
        v.dir === 'NE'
          ? 'Rear-Right'
          : v.dir === 'NW'
            ? 'Rear-Left'
            : v.dir === 'SE'
              ? 'Front-Right'
              : 'Front-Left';
      return `<g data-direction="${v.dir}">
        <ellipse cx="${f(v.cx)}" cy="${f(v.floorY)}" rx="${f(rx)}" ry="${f(ry)}" fill="none" stroke="#52B3A6" stroke-opacity="0.34"/>
        <ellipse cx="${f(v.cx)}" cy="${f(v.floorY)}" rx="${f(rx * 0.72)}" ry="${f(ry * 0.72)}" fill="none" stroke="#82E0CE" stroke-opacity="0.18" stroke-dasharray="3 4"/>
        <line x1="${f(bx)}" y1="${f(by)}" x2="${f(hx - aux * headLen * 0.65)}" y2="${f(hy - auy * headLen * 0.65)}" stroke="${meta.accentHex}" stroke-width="1.9" stroke-linecap="round"/>
        <polygon points="${chevronPts}" fill="${meta.accentHex}"/>
        <g transform="translate(${f(v.cx)} ${f(v.floorY)}) scale(${f(v.scale * mirror)} ${f(v.scale)})">
          ${body}
        </g>
        <text x="${f(v.cx)}" y="${f(v.floorY + ry + 20)}" text-anchor="middle" fill="#F7F1E5" font-family="sans-serif" font-size="11" font-weight="600">${meta.code} · ${angleName}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}" data-shader-mode="${shaderMode}" data-render-context="${renderContext}">
  <rect width="100%" height="100%" fill="#0E1617"/>
  ${groups}
</svg>`;
}
