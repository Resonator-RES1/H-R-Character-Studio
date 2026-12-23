/**
 * Hearth & Roast Studio — Layered Flowing Hair Lock Renderer
 *
 * Draws soft, cohesive storybook long hair as a unified matte flowing curtain
 * with staggered rounded lower locks, subtle inner depth tips, delicate side
 * wisps, and dynamic tip sway while keeping the crown root anchored to the skull.
 * Zero glossy beetle glare, zero spiky root-to-crown lines, zero head sliver leaks.
 */

import { clamp, type CapsuleGeometryMetrics } from './capsuleEngine';
import type { HairRigSolution } from './hairEngine';
import type { MannequinFinishId } from './types';

export interface LayeredLongHairOptions {
  m: CapsuleGeometryMetrics;
  hairHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  hasHat: boolean;
  hairLagRad: number;
  hairTipLagRad?: number;
  waddleRollRad?: number;
  phase?: number;
  finish: MannequinFinishId;
  shadeHex: (hex: string, delta: number) => string;
  hairRig?: HairRigSolution;
}

/**
 * Applies a crown-anchored horizontal shear & subtle vertical tip bounce so ANY hair
 * style keeps its roots locked tightly to the skull while lower locks whip and sway
 * organically instead of rotating like a single rigid brick.
 */
export function applyCrownAnchoredHairShear(
  ctx: CanvasRenderingContext2D,
  crownPivotY: number,
  shearX: number,
  bounceY = 0
): void {
  const safeShear = clamp(shearX, -0.34, 0.34);
  const safeStretchY = 1 + clamp(bounceY * 0.012, -0.06, 0.08);
  ctx.translate(0, crownPivotY);
  ctx.transform(1, 0, safeShear, safeStretchY, 0, 0);
  ctx.translate(0, -crownPivotY);
}

interface TipNode {
  /** Base horizontal fraction across curtain width (-1..+1) */
  xFrac: number;
  /** Offset downward from base hemY (positive = longer lock tip, negative = notch valley) */
  dy: number;
  /** Sway multiplier relative to primary hair lag */
  swayMul: number;
  /** Phase offset for subtle idle breathing */
  phaseOff: number;
  /** True for tip peaks, false for inner split valleys */
  isTip: boolean;
}

interface HairCurtainGeom {
  topY: number;
  crownHW: number;
  midHW: number;
  hemHW: number;
  hemY: number;
  apexX: number;
  whorlX: number;
  lScale: number;
  rScale: number;
  leftShoulderY: number;
  rightShoulderY: number;
  swayMid: number;
  swayTip: number;
  /** Outer flowing contour bottom nodes from right (+X) to left (-X) */
  hemNodes: Array<{ x: number; y: number; isTip: boolean }>;
  /** Shaded inner depth lock panels peeking through hem notches */
  underTips: Array<{ cx: number; topY: number; tipX: number; tipY: number; hw: number; toneDelta: number }>;
  /** Soft internal hair-mass parting curves (mid-to-tip only, never crossing crown) */
  splitSeams: Array<{ x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; alpha: number }>;
  /** Subtle flowing cheek/shoulder wisps for airy organic silhouette */
  wisps: Array<{ rootX: number; rootY: number; midX: number; midY: number; tipX: number; tipY: number; w: number; toneDelta: number }>;
  /** Soft side-swept rear strands flanking behind cheeks in front (SE/SW) view */
  frontLocks: Array<{ side: -1 | 1; rootX: number; rootY: number; midX: number; midY: number; tipX: number; tipY: number; hw: number; toneDelta: number }>;
}

const REAR_HEM_SPEC: readonly TipNode[] = [
  { xFrac: 0.96, dy: -6, swayMul: 0.95, phaseOff: 3.6, isTip: true },
  { xFrac: 0.72, dy: -16, swayMul: 0.72, phaseOff: 3.1, isTip: false },
  { xFrac: 0.46, dy: 2, swayMul: 1.05, phaseOff: 2.5, isTip: true },
  { xFrac: 0.16, dy: -14, swayMul: 0.76, phaseOff: 1.8, isTip: false },
  { xFrac: -0.06, dy: 8, swayMul: 1.0, phaseOff: 1.2, isTip: true },
  { xFrac: -0.34, dy: -15, swayMul: 0.74, phaseOff: 0.7, isTip: false },
  { xFrac: -0.58, dy: 3, swayMul: 1.08, phaseOff: 0.3, isTip: true },
  { xFrac: -0.80, dy: -14, swayMul: 0.78, phaseOff: 0.1, isTip: false },
  { xFrac: -0.97, dy: -4, swayMul: 0.98, phaseOff: 0.0, isTip: true },
];

function computeHairCurtainGeom(opts: LayeredLongHairOptions): HairCurtainGeom {
  const { m, isFront, hasHat, hairLagRad, hairTipLagRad, waddleRollRad = 0, phase = 0, hairRig } = opts;

  const topY = hairRig
    ? hairRig.anchors.scalpTopY
    : m.crownLocalY - (hasHat ? 0.5 : 3.8);
  // Generous crown half-width guarantees ZERO cream head sliver peeks out in NE/NW
  const crownHW = Math.max(m.topHalfW, m.cheekHalfW) + (hasHat ? 3.2 : 4.8);
  const midHW = Math.max(m.cheekHalfW, m.midHalfW) + (hasHat ? 3.6 : 5.2);
  const hemHW = Math.max(m.baseHalfW, midHW) * 0.99;
  const hemY = m.bottomLocalY - 11;

  // Off-center 3/4 rear crown whorl (-6.2 keeps subtle isometric turn bias)
  const whorlX = isFront ? 0 : -6.2;
  const apexX = isFront ? 0 : -4.2;
  const lScale = isFront ? 1.0 : 1.05;
  const rScale = isFront ? 1.0 : 0.99;

  const idleBreath = (hairRig ? hairRig.motion.breathWave : Math.sin(phase * Math.PI * 2)) * 1.4;
  const effectiveTip = hairTipLagRad ?? hairLagRad * 1.25;
  const lagMid = hairRig
    ? clamp(-hairRig.motion.backMidShear * 52, -16, 16)
    : clamp(hairLagRad * 42 - waddleRollRad * 16, -14, 14);
  const lagBase = hairRig
    ? clamp(-hairRig.motion.backTipShear * 58, -22, 22)
    : clamp(effectiveTip * 48 - waddleRollRad * 22, -20, 20);
  const swayMid = lagMid * 0.48 + idleBreath * 0.35;
  const swayTip = lagBase + idleBreath;

  const hemNodes = REAR_HEM_SPEC.map((n) => {
    const scale = n.xFrac < 0 ? lScale : rScale;
    const ripple = Math.sin(phase * Math.PI * 2 + n.phaseOff) * (n.isTip ? 1.8 : 0.8);
    const localSway = lagBase * n.swayMul + ripple;
    return {
      x: (isFront ? 0 : -1.8) + n.xFrac * hemHW * scale + localSway,
      y: hemY + n.dy,
      isTip: n.isTip,
    };
  });

  // 3 shaded inner-layer hair panels softly visible behind the hem V-notches
  const underTips = [
    { xFrac: 0.68, dy: 4, hw: hemHW * 0.24, toneDelta: -18, swayMul: 0.72 },
    { xFrac: 0.16, dy: 6, hw: hemHW * 0.28, toneDelta: -22, swayMul: 0.66 },
    { xFrac: -0.34, dy: 5, hw: hemHW * 0.25, toneDelta: -19, swayMul: 0.70 },
    { xFrac: -0.78, dy: 1, hw: hemHW * 0.22, toneDelta: -20, swayMul: 0.76 },
  ].map((u) => {
    const scale = u.xFrac < 0 ? lScale : rScale;
    const baseCx = (isFront ? 0 : -1.8) + u.xFrac * hemHW * scale;
    return {
      cx: baseCx + lagBase * 0.22,
      topY: m.chestLocalY + 18,
      tipX: baseCx + lagBase * u.swayMul + idleBreath * 0.5,
      tipY: hemY + u.dy,
      hw: u.hw,
      toneDelta: u.toneDelta,
    };
  });

  // Soft internal strand parting curves starting BELOW mid-head so the crown stays seamless & silky
  const splitSeams = [
    { xFrac: -0.58, startFrac: 0.44, endFrac: -0.72, dy: -11, alpha: 0.36 },
    { xFrac: -0.32, startFrac: 0.40, endFrac: -0.34, dy: -15, alpha: 0.44 },
    { xFrac: 0.14, startFrac: 0.42, endFrac: 0.16, dy: -14, alpha: 0.42 },
    { xFrac: 0.62, startFrac: 0.48, endFrac: 0.72, dy: -16, alpha: 0.36 },
  ].map((s) => {
    const scale0 = s.xFrac < 0 ? lScale : rScale;
    const scale1 = s.endFrac < 0 ? lScale : rScale;
    const y0 = topY + (hemY - topY) * s.startFrac;
    const y1 = hemY + s.dy;
    const x0 = (isFront ? 0 : -2.6) + s.xFrac * midHW * 0.88 * scale0 + swayMid * 0.35;
    const x1 = (isFront ? 0 : -1.8) + s.endFrac * hemHW * scale1 + swayTip * 0.76;
    return {
      x0,
      y0,
      cx: (x0 + x1) * 0.5 + (s.xFrac < 0 ? -3.0 : 3.0) + swayMid * 0.4,
      cy: (y0 + y1) * 0.54,
      x1,
      y1,
      alpha: s.alpha,
    };
  });

  // Gentle curved outer face/shoulder wisps (hug silhouette smoothly, no sticking-out spider legs)
  const wisps = [-1, 1].map((side) => {
    const scale = side < 0 ? lScale : rScale;
    const rootX = side * (crownHW * 0.86 * scale);
    const rootY = m.faceLocalY + 12;
    const midX = side * (midHW * 1.03 * scale) + swayMid * 0.7;
    const midY = m.chestLocalY + 18;
    const tipX = side * (hemHW * 0.96 * scale) + swayTip * 1.25;
    const tipY = hemY - 22 + (side < 0 ? 4 : -2);
    return {
      rootX,
      rootY,
      midX,
      midY,
      tipX,
      tipY,
      w: 5.5,
      toneDelta: side < 0 ? 4 : -6,
    };
  });

  // Front view (SE/SW): lush curved locks flowing visibly behind temples & cheeks down past shoulders
  const frontLocks: HairCurtainGeom['frontLocks'] = [-1, 1].map((side) => {
    const s = side as -1 | 1;
    const rootX = s * (m.cheekHalfW * 0.68);
    const rootY = m.faceLocalY - 14;
    const midX = s * (Math.max(m.cheekHalfW, m.midHalfW * 0.96) + 7.2) + swayMid * 0.55;
    const midY = m.chestLocalY + 18;
    const tipX = s * (Math.max(m.cheekHalfW, m.baseHalfW * 0.94) + 3.2) + swayTip * 1.1;
    const tipY = hemY + (s < 0 ? 1 : -3);
    return {
      side: s,
      rootX,
      rootY,
      midX,
      midY,
      tipX,
      tipY,
      hw: 11.8,
      toneDelta: s < 0 ? -4 : -10,
    };
  });

  return {
    topY,
    crownHW,
    midHW,
    hemHW,
    hemY,
    apexX,
    whorlX,
    lScale,
    rScale,
    leftShoulderY: m.faceLocalY + 16,
    rightShoulderY: m.faceLocalY + 14,
    swayMid,
    swayTip,
    hemNodes,
    underTips,
    splitSeams,
    wisps,
    frontLocks,
  };
}

/**
 * Traces the smooth outer silhouette of the rear hair curtain.
 * Soft rounded lock tips at the hem — zero flat cuts, zero sharp daggers.
 */
function traceRearCurtain(ctx: CanvasRenderingContext2D, g: HairCurtainGeom): void {
  const { apexX, topY, crownHW, midHW, lScale, rScale, hemNodes, swayMid } = g;
  const rightMidX = midHW * 1.01 * rScale + swayMid;
  const leftMidX = -midHW * 1.01 * lScale + swayMid;
  const midY = (g.topY + g.hemY) * 0.56;

  ctx.beginPath();
  ctx.moveTo(apexX, topY);
  // Right dome down to outer hem lock
  ctx.bezierCurveTo(
    apexX + crownHW * 0.72 * rScale,
    topY - 0.8,
    crownHW * 1.06 * rScale,
    topY + 20,
    rightMidX,
    midY
  );
  ctx.quadraticCurveTo(
    rightMidX + 2.2,
    g.hemY - 26,
    hemNodes[0].x,
    hemNodes[0].y
  );

  // Smooth soft wavy storybook lock tips across the lower hem (rounded, plush, never spiky)
  for (let i = 0; i < hemNodes.length - 1; i++) {
    const curr = hemNodes[i];
    const next = hemNodes[i + 1];
    if (curr.isTip && !next.isTip) {
      ctx.quadraticCurveTo(
        curr.x + (next.x - curr.x) * 0.42,
        curr.y + 4.5,
        next.x,
        next.y
      );
    } else {
      ctx.quadraticCurveTo(
        curr.x + (next.x - curr.x) * 0.58,
        next.y + 4.5,
        next.x,
        next.y
      );
    }
  }

  // Left outer hem lock back up to rounded crown dome
  const last = hemNodes[hemNodes.length - 1];
  ctx.quadraticCurveTo(leftMidX - 2.2, g.hemY - 26, leftMidX, midY);
  ctx.bezierCurveTo(
    -crownHW * 1.06 * lScale,
    topY + 20,
    apexX - crownHW * 0.72 * lScale,
    topY - 0.8,
    apexX,
    topY
  );
  void last;
  ctx.closePath();
}

function buildRearCurtainD(g: HairCurtainGeom): string {
  const f = (n: number) => n.toFixed(1);
  const { apexX, topY, crownHW, midHW, lScale, rScale, hemNodes, swayMid } = g;
  const rightMidX = midHW * 1.01 * rScale + swayMid;
  const leftMidX = -midHW * 1.01 * lScale + swayMid;
  const midY = (g.topY + g.hemY) * 0.56;

  let d = `M ${f(apexX)} ${f(topY)} `;
  d += `C ${f(apexX + crownHW * 0.72 * rScale)} ${f(topY - 0.8)} ${f(crownHW * 1.06 * rScale)} ${f(topY + 20)} ${f(rightMidX)} ${f(midY)} `;
  d += `Q ${f(rightMidX + 2.2)} ${f(g.hemY - 26)} ${f(hemNodes[0].x)} ${f(hemNodes[0].y)} `;

  for (let i = 0; i < hemNodes.length - 1; i++) {
    const curr = hemNodes[i];
    const next = hemNodes[i + 1];
    if (curr.isTip && !next.isTip) {
      d += `Q ${f(curr.x + (next.x - curr.x) * 0.42)} ${f(curr.y + 4.5)} ${f(next.x)} ${f(next.y)} `;
    } else {
      d += `Q ${f(curr.x + (next.x - curr.x) * 0.58)} ${f(next.y + 4.5)} ${f(next.x)} ${f(next.y)} `;
    }
  }

  d += `Q ${f(leftMidX - 2.2)} ${f(g.hemY - 26)} ${f(leftMidX)} ${f(midY)} `;
  d += `C ${f(-crownHW * 1.06 * lScale)} ${f(topY + 20)} ${f(apexX - crownHW * 0.72 * lScale)} ${f(topY - 0.8)} ${f(apexX)} ${f(topY)} Z`;
  return d;
}

function traceFrontLock(
  ctx: CanvasRenderingContext2D,
  fl: HairCurtainGeom['frontLocks'][number]
): void {
  const s = fl.side;
  ctx.beginPath();
  ctx.moveTo(fl.rootX - s * 4, fl.rootY);
  ctx.bezierCurveTo(
    fl.midX + s * fl.hw * 0.85,
    fl.midY - 20,
    fl.midX + s * fl.hw * 0.9,
    fl.midY + 14,
    fl.tipX,
    fl.tipY
  );
  // Subtle feathered inner curve back up toward body silhouette
  ctx.quadraticCurveTo(
    fl.tipX - s * fl.hw * 0.85,
    fl.tipY - 12,
    fl.midX - s * fl.hw * 0.9,
    fl.midY
  );
  ctx.quadraticCurveTo(fl.rootX - s * 8, fl.rootY + 16, fl.rootX - s * 4, fl.rootY);
  ctx.closePath();
}

function buildFrontLockD(fl: HairCurtainGeom['frontLocks'][number]): string {
  const f = (n: number) => n.toFixed(1);
  const s = fl.side;
  return (
    `M ${f(fl.rootX - s * 4)} ${f(fl.rootY)} ` +
    `C ${f(fl.midX + s * fl.hw * 0.85)} ${f(fl.midY - 20)} ${f(fl.midX + s * fl.hw * 0.9)} ${f(fl.midY + 14)} ${f(fl.tipX)} ${f(fl.tipY)} ` +
    `Q ${f(fl.tipX - s * fl.hw * 0.85)} ${f(fl.tipY - 12)} ${f(fl.midX - s * fl.hw * 0.9)} ${f(fl.midY)} ` +
    `Q ${f(fl.rootX - s * 8)} ${f(fl.rootY + 16)} ${f(fl.rootX - s * 4)} ${f(fl.rootY)} Z`
  );
}

/**
 * Draws lush, soft, storybook-matte `long_curtain` hair in Canvas2D.
 */
export function drawLayeredLongCurtainHair(
  ctx: CanvasRenderingContext2D,
  opts: LayeredLongHairOptions
): void {
  const { hairHex, inkHex, inkW, isFront, hasHat, shadeHex } = opts;
  const g = computeHairCurtainGeom(opts);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isFront) {
    // SE/SW rear flowing locks gently peeking behind shoulders & framing silhouette
    for (const fl of g.frontLocks) {
      const grad = ctx.createLinearGradient(fl.rootX, fl.rootY, fl.tipX, fl.tipY);
      grad.addColorStop(0, shadeHex(hairHex, fl.toneDelta + 4));
      grad.addColorStop(0.55, shadeHex(hairHex, fl.toneDelta));
      grad.addColorStop(1, shadeHex(hairHex, fl.toneDelta - 14));
      traceFrontLock(ctx, fl);
      ctx.fillStyle = grad;
      ctx.fill();

      // Delicate inner silk fold line on lower half
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 244, 228, 0.12)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(fl.midX + fl.side * 1.5, fl.midY - 8);
      ctx.quadraticCurveTo(fl.midX + fl.side * 3.0, fl.midY + 10, fl.tipX + fl.side * 0.6, fl.tipY - 12);
      ctx.stroke();
      ctx.restore();

      traceFrontLock(ctx, fl);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = Math.max(1.4, inkW * 0.84);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // NE/NW: 1) Shaded inner under-hair tips peeking through lower V-notches
  for (const u of g.underTips) {
    ctx.beginPath();
    ctx.moveTo(u.cx - u.hw, u.topY);
    ctx.quadraticCurveTo(u.tipX - u.hw * 0.65, u.tipY - 8, u.tipX, u.tipY);
    ctx.quadraticCurveTo(u.tipX + u.hw * 0.65, u.tipY - 8, u.cx + u.hw, u.topY);
    ctx.closePath();
    ctx.fillStyle = shadeHex(hairHex, u.toneDelta);
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.2, inkW * 0.72);
    ctx.stroke();
  }

  // 2) Graceful soft outer wisps hugging the hair contour subtly
  for (const w of g.wisps) {
    const dir = w.rootX < 0 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(w.rootX, w.rootY);
    ctx.quadraticCurveTo(w.midX + dir * w.w * 0.75, w.midY, w.tipX, w.tipY);
    ctx.quadraticCurveTo(w.midX - dir * w.w * 0.35, w.midY + 4, w.rootX - dir * 3.0, w.rootY + 8);
    ctx.closePath();
    ctx.fillStyle = shadeHex(hairHex, w.toneDelta);
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.15, inkW * 0.68);
    ctx.stroke();
  }

  // 3) Unified continuous flowing hair curtain (no dreadlocks, no white sliver!)
  const curtainGrad = ctx.createLinearGradient(0, g.topY, 0, g.hemY + 12);
  curtainGrad.addColorStop(0, shadeHex(hairHex, 10));
  curtainGrad.addColorStop(0.28, shadeHex(hairHex, 4));
  curtainGrad.addColorStop(0.66, hairHex);
  curtainGrad.addColorStop(1, shadeHex(hairHex, -16));
  traceRearCurtain(ctx, g);
  ctx.fillStyle = curtainGrad;
  ctx.fill();

  // 4) Soft internal painterly shading & lower silk parting grooves (clipped inside curtain)
  ctx.save();
  traceRearCurtain(ctx, g);
  ctx.clip();

  // Subtle side-volume ambient darkening so the hair wraps cylindrically around the head
  const wrapGrad = ctx.createLinearGradient(-g.midHW, 0, g.midHW, 0);
  wrapGrad.addColorStop(0, 'rgba(28, 14, 8, 0.22)');
  wrapGrad.addColorStop(0.20, 'rgba(28, 14, 8, 0)');
  wrapGrad.addColorStop(0.55, 'rgba(255, 246, 232, 0.05)');
  wrapGrad.addColorStop(0.84, 'rgba(28, 14, 8, 0)');
  wrapGrad.addColorStop(1, 'rgba(28, 14, 8, 0.24)');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(-g.midHW * 1.4, g.topY - 6, g.midHW * 2.8, g.hemY - g.topY + 32);

  // Soft diffused matte crown sheen halo (zero plastic white pills or carapace arcs)
  if (!hasHat) {
    const sheenY = g.topY + 26;
    const halo = ctx.createRadialGradient(g.whorlX + 1.5, sheenY, 2, g.whorlX + 1, sheenY + 2, g.crownHW * 0.72);
    halo.addColorStop(0, 'rgba(255, 248, 234, 0.14)');
    halo.addColorStop(0.52, 'rgba(255, 248, 234, 0.05)');
    halo.addColorStop(1, 'rgba(255, 248, 234, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(g.whorlX + 1, sheenY + 2, g.crownHW * 0.72, 13, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Very subtle curved silk warmth arcs following the dome sweep (no straight vertical stripes!)
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.065)';
    ctx.lineWidth = 5.5;
    for (const [xf, bend] of [[-0.48, -9], [-0.08, -2], [0.34, 8]] as const) {
      const rx = xf * g.midHW + g.swayMid * 0.16;
      ctx.beginPath();
      ctx.moveTo(rx + bend * 0.25, g.topY + 26);
      ctx.quadraticCurveTo(rx + bend, g.topY + 52, rx + bend * 0.4 + g.swayMid * 0.3, g.topY + 78);
      ctx.stroke();
    }
  } else {
    // Soft feathered hat contact AO
    const hatAo = ctx.createRadialGradient(g.whorlX * 0.5, g.topY + 12, g.crownHW * 0.2, g.whorlX * 0.4, g.topY + 15, g.crownHW * 1.15);
    hatAo.addColorStop(0, 'rgba(24, 12, 6, 0.28)');
    hatAo.addColorStop(0.6, 'rgba(24, 12, 6, 0.12)');
    hatAo.addColorStop(1, 'rgba(24, 12, 6, 0)');
    ctx.fillStyle = hatAo;
    ctx.beginPath();
    ctx.ellipse(g.whorlX * 0.4, g.topY + 16, g.crownHW * 1.12, 11, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft tonal ribbons defining overlapping layers (NO dark outlines running to crown!)
  for (const s of g.splitSeams) {
    // Soft deep crease fading smoothly up toward mid-hair
    const creaseGrad = ctx.createLinearGradient(s.x0, s.y0, s.x1, s.y1);
    creaseGrad.addColorStop(0, 'rgba(32, 16, 10, 0)');
    creaseGrad.addColorStop(0.45, `rgba(32, 16, 10, ${(s.alpha * 0.48).toFixed(2)})`);
    creaseGrad.addColorStop(1, `rgba(32, 16, 10, ${s.alpha.toFixed(2)})`);
    ctx.strokeStyle = creaseGrad;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
    ctx.stroke();

    // Gentle sunlit ridge right beside each soft lower separation
    const hiGrad = ctx.createLinearGradient(s.x0 - 3, s.y0, s.x1 - 3, s.y1);
    hiGrad.addColorStop(0, 'rgba(255, 246, 232, 0)');
    hiGrad.addColorStop(0.5, 'rgba(255, 246, 232, 0.08)');
    hiGrad.addColorStop(1, 'rgba(255, 246, 232, 0.02)');
    ctx.strokeStyle = hiGrad;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(s.x0 - 3.5, s.y0 + 6);
    ctx.quadraticCurveTo(s.cx - 3.5, s.cy + 4, s.x1 - 2.5, s.y1 - 6);
    ctx.stroke();
  }

  ctx.restore();

  // 5) Crisp outer espresso-ink silhouette around unified curtain
  traceRearCurtain(ctx, g);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = Math.max(1.8, inkW * 0.94);
  ctx.stroke();

  // Subtle short ink accents ONLY inside the bottom V-notches (gives feathery tips crispness without dreadlocks)
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = Math.max(1.1, inkW * 0.56);
  for (const s of g.splitSeams) {
    const startX = s.cx + (s.x1 - s.cx) * 0.45;
    const startY = s.cy + (s.y1 - s.cy) * 0.45;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo((startX + s.x1) * 0.5, (startY + s.y1) * 0.5 + 1.5, s.x1, s.y1);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Generates matching layered flowing SVG markup for `long_curtain` export.
 */
export function buildLongCurtainSvg(opts: LayeredLongHairOptions): string {
  const { hairHex, inkHex, inkW, isFront, shadeHex } = opts;
  const f = (n: number) => n.toFixed(1);
  const g = computeHairCurtainGeom(opts);

  if (isFront) {
    return g.frontLocks
      .map(
        (fl) =>
          `<path d="${buildFrontLockD(fl)}" fill="${shadeHex(hairHex, fl.toneDelta)}" stroke="${inkHex}" stroke-width="${f(Math.max(1.4, inkW * 0.84))}" stroke-linejoin="round"/>`
      )
      .join('');
  }

  const parts: string[] = [];
  // Inner shaded depth panels
  for (const u of g.underTips) {
    parts.push(
      `<path d="M ${f(u.cx - u.hw)} ${f(u.topY)} Q ${f(u.tipX - u.hw * 0.65)} ${f(u.tipY - 8)} ${f(u.tipX)} ${f(u.tipY)} Q ${f(u.tipX + u.hw * 0.65)} ${f(u.tipY - 8)} ${f(u.cx + u.hw)} ${f(u.topY)} Z" fill="${shadeHex(hairHex, u.toneDelta)}" stroke="${inkHex}" stroke-width="${f(Math.max(1.2, inkW * 0.72))}" stroke-linejoin="round"/>`
    );
  }
  // Delicate outer wisps
  for (const w of g.wisps) {
    const dir = w.rootX < 0 ? -1 : 1;
    parts.push(
      `<path d="M ${f(w.rootX)} ${f(w.rootY)} Q ${f(w.midX + dir * w.w * 0.75)} ${f(w.midY)} ${f(w.tipX)} ${f(w.tipY)} Q ${f(w.midX - dir * w.w * 0.35)} ${f(w.midY + 4)} ${f(w.rootX - dir * 3.0)} ${f(w.rootY + 8)} Z" fill="${shadeHex(hairHex, w.toneDelta)}" stroke="${inkHex}" stroke-width="${f(Math.max(1.15, inkW * 0.68))}" stroke-linejoin="round"/>`
    );
  }
  // Metadata marker for whorlX (-6.2 in NE/NW) + unified flowing curtain
  parts.push(
    `<path data-hair-whorl="${f(g.whorlX)}" d="${buildRearCurtainD(g)}" fill="${hairHex}" stroke="${inkHex}" stroke-width="${f(Math.max(1.8, inkW * 0.94))}" stroke-linejoin="round"/>`
  );
  // Soft short notch accent lines at hem only (matching Canvas2D)
  for (const s of g.splitSeams) {
    const startX = s.cx + (s.x1 - s.cx) * 0.45;
    const startY = s.cy + (s.y1 - s.cy) * 0.45;
    parts.push(
      `<path d="M ${f(startX)} ${f(startY)} Q ${f((startX + s.x1) * 0.5)} ${f((startY + s.y1) * 0.5 + 1.5)} ${f(s.x1)} ${f(s.y1)}" fill="none" stroke="${inkHex}" stroke-width="${f(Math.max(1.1, inkW * 0.56))}" stroke-linecap="round"/>`
    );
  }
  return parts.join('');
}
