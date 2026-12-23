/**
 * Hearth & Roast — Layered Hair Detail Renderer (Side Locks, Top Extensions, Hair Accessories)
 *
 * Renders the three composable Style 4 hair slots with cohesive felted-wool gradients,
 * feathered strand highlights, and strict 3/4 orientation bias:
 *   - FRONT_34 (SE/SW): primary parting, clips, and high-detail framing bias toward +X.
 *   - BACK_34  (NE/NW): rear extensions, nape clips, and bows bias toward -X while
 *                       side-lock wisps peek subtly around the curved cheek silhouette.
 */

import type { CapsuleGeometryMetrics } from './capsuleEngine';
import type { HairRigSolution } from './hairEngine';
import type {
  HairAccessoryStyleId,
  HairExtensionStyleId,
  HairSideStyleId,
  MannequinFinishId,
} from './types';
import type { ExtendedPatternHelpers } from './wardrobeExtendedRenderer';

export interface HairSideLocksArgs {
  ctx: CanvasRenderingContext2D;
  style: HairSideStyleId;
  m: CapsuleGeometryMetrics;
  hairHex: string;
  accentHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  hasHat: boolean;
  parallaxX: number;
  parallaxY: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
  hairRig?: HairRigSolution;
}

export interface HairExtensionArgs {
  ctx: CanvasRenderingContext2D;
  style: HairExtensionStyleId;
  m: CapsuleGeometryMetrics;
  hairHex: string;
  accentHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  hasHat: boolean;
  parallaxX: number;
  parallaxY: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
  hairRig?: HairRigSolution;
}

export interface HairAccessoryArgs {
  ctx: CanvasRenderingContext2D;
  style: HairAccessoryStyleId;
  m: CapsuleGeometryMetrics;
  accessoryHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  hasHat: boolean;
  parallaxX: number;
  parallaxY: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
  hairRig?: HairRigSolution;
}

function makeHairGrad(
  ctx: CanvasRenderingContext2D,
  hairHex: string,
  topY: number,
  botY: number,
  shadeHex: (hex: string, amount: number) => string
): CanvasGradient {
  const grad = ctx.createLinearGradient(0, topY, 0, botY);
  grad.addColorStop(0, shadeHex(hairHex, 18));
  grad.addColorStop(0.62, hairHex);
  grad.addColorStop(1, shadeHex(hairHex, -18));
  return grad;
}

function drawLockSheen(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTop: number,
  yBot: number,
  dir: number
) {
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + dir * 0.8, yTop + 4);
  ctx.quadraticCurveTo(x + dir * 2.2, (yTop + yBot) * 0.5, x + dir * 0.5, yBot - 5);
  ctx.stroke();
}

/**
 * Renders side locks / framing wisps along both curved cheeks.
 * In FRONT_34 (L09), locks hug the cheek & taper gently into the neck pinch.
 * In BACK_34 (L03), subtle foreshortened tips peek cleanly around the rear cheek edge.
 */
export function drawHairSideLocks(a: HairSideLocksArgs): boolean {
  const {
    ctx,
    style,
    m,
    hairHex,
    accentHex,
    inkHex,
    inkW,
    isFront,
    hasHat,
    parallaxX,
    parallaxY,
    finish,
    h,
    hairRig,
  } = a;
  if (style === 'none') return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const ribbonHex = isGrey ? '#8A929A' : accentHex;
  const anchorY = hairRig
    ? hairRig.anchors.templeY
    : m.faceLocalY - (hasHat ? 4.5 : 8.0) + parallaxY * 0.45;
  const cheekW = hairRig
    ? hairRig.anchors.templeHW
    : h.halfWidthAtY(m, m.faceLocalY + 4) + (hasHat ? 1.5 : 2.6);
  // Tuck side-lock roots INTO the skull temple contour so locks never float outside bare cheeks
  const rootInset = hairRig ? hairRig.anchors.sideRootInsetPx : 3.2;
  const shiftX = isFront ? parallaxX * 0.25 : -4.5;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const sides: (-1 | 1)[] = [-1, 1];
  for (const side of sides) {
    // 3/4 depth weighting: near cheek (left in SE, right in NE) hugs forward cheek; far edge stays tucked tighter
    const isNearSide = isFront ? side === -1 : side === 1;
    const widthScale = isFront ? (isNearSide ? 1.08 : 0.86) : isNearSide ? 1.02 : 0.62;
    const baseX = isFront
      ? side * (cheekW - rootInset * 0.35) + shiftX * 0.35
      : side < 0
        ? -(cheekW - rootInset * 0.2) + shiftX * 0.15
        : cheekW * 0.88 - rootInset * 0.2 + shiftX * 0.25;
    const rimSnapY =
      hairRig && (hairRig.hatFit.kind === 'full_crown' || hairRig.hatFit.kind === 'rear_wrap')
        ? Math.max(anchorY, hairRig.hatFit.rimYAtX(baseX) - 2.5)
        : anchorY;
    const topY = rimSnapY;

    const grad = makeHairGrad(ctx, hairHex, topY, topY + 44, h.shadeHex);
    ctx.fillStyle = grad;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * (isFront ? 0.88 : 0.8);

    const drawRibbonTie = (tx: number, ty: number, r = 3.2) => {
      ctx.fillStyle = ribbonHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.62;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(tx + s * (r * 0.95), ty, r * 0.85, r * 0.56, s * -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(tx, ty, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = grad;
      ctx.lineWidth = inkW * (isFront ? 0.88 : 0.8);
    };

    if (style === 'cheek_wisps') {
      const len = (isFront ? 22 : 14) * (isNearSide ? 1.05 : 0.9);
      const w = 5.4 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * w, topY);
      ctx.quadraticCurveTo(baseX + side * (w * 0.9), topY + len * 0.48, baseX - side * 1.4, topY + len);
      ctx.quadraticCurveTo(baseX - side * (w * 0.55), topY + len * 0.58, baseX - side * (w * 1.15), topY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) drawLockSheen(ctx, baseX - side * 1.2, topY, topY + len, side);
    } else if (style === 'hime_drops') {
      // Classic straight-cut blunt cheek-drop panels
      const len = isFront ? 28 : 19;
      const w = 7.4 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * (w * 0.72), topY);
      ctx.lineTo(baseX + side * (w * 0.48), topY + 2);
      ctx.quadraticCurveTo(baseX + side * (w * 0.56), topY + len * 0.65, baseX + side * (w * 0.34), topY + len);
      ctx.quadraticCurveTo(baseX - side * (w * 0.2), topY + len + 1.8, baseX - side * (w * 0.68), topY + len - 0.8);
      ctx.quadraticCurveTo(baseX - side * (w * 0.82), topY + len * 0.55, baseX - side * (w * 0.72), topY);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      h.applyPattern(ctx, 'felted_wool', finish);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.24)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(baseX - side * 1.0, topY + 3);
      ctx.lineTo(baseX - side * 1.0, topY + len - 2);
      ctx.stroke();
      ctx.restore();
      ctx.stroke();
    } else if (style === 'ringlet_curls') {
      const coils = isFront ? 4 : 3;
      const rBase = 5.4 * widthScale;
      for (let i = coils - 1; i >= 0; i--) {
        const cy = topY + 6 + i * 8.2;
        const cx = baseX + side * (i % 2 === 0 ? 1.8 : -0.8) * (1 + i * 0.08);
        const rx = rBase * (1 - i * 0.08);
        const ry = 5.6 * (1 - i * 0.06);
        ctx.fillStyle = makeHairGrad(ctx, hairHex, cy - ry, cy + ry, h.shadeHex);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, side * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isFront) {
          ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(cx, cy - 0.8, rx * 0.6, Math.PI * 1.1, Math.PI * 1.75);
          ctx.stroke();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW * 0.86;
        }
      }
    } else if (style === 'braid_drops' || style === 'ribbon_locks') {
      const links = isFront ? 4 : 3;
      const w = 5.2 * widthScale;
      for (let i = 0; i < links; i++) {
        const cy = topY + 7 + i * 7.8;
        const cx = baseX + side * (1.2 - i * 0.35);
        ctx.beginPath();
        ctx.ellipse(cx, cy, w, 4.9, side * (i % 2 === 0 ? 0.32 : -0.28), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Tapered tail tip
      const endY = topY + 7 + links * 7.8;
      const endX = baseX + side * (1.2 - links * 0.35);
      ctx.beginPath();
      ctx.moveTo(endX - w * 0.55, endY - 4);
      ctx.quadraticCurveTo(endX, endY + 5, endX + w * 0.55, endY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (style === 'ribbon_locks' && isFront) {
        drawRibbonTie(endX, endY - 4.5, 3.6);
      } else if (isFront) {
        ctx.fillStyle = ribbonHex;
        ctx.beginPath();
        ctx.roundRect(endX - 3.6, endY - 5.2, 7.2, 3.2, 1.4);
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'feathered_tuck') {
      // Soft two-step feathered wisps curving slightly away then back behind the cheek
      const len = isFront ? 24 : 16;
      const w = 6.2 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * (w * 0.7), topY);
      ctx.bezierCurveTo(
        baseX + side * (w * 0.9),
        topY + len * 0.32,
        baseX + side * (w * 0.5),
        topY + len * 0.85,
        baseX - side * 2.2,
        topY + len
      );
      ctx.quadraticCurveTo(baseX + side * 0.8, topY + len * 0.6, baseX - side * (w * 0.35), topY + len * 0.48);
      ctx.quadraticCurveTo(baseX - side * (w * 0.9), topY + len * 0.68, baseX - side * (w * 1.15), topY + len * 0.5);
      ctx.quadraticCurveTo(baseX - side * (w * 0.95), topY + len * 0.2, baseX - side * (w * 0.7), topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) drawLockSheen(ctx, baseX, topY, topY + len * 0.9, side);
    } else if (style === 'bob_huggers') {
      // Plump rounded C-curl inward huggers around the lower cheeks
      const len = isFront ? 27 : 18;
      const w = 7.4 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * (w * 0.55), topY);
      ctx.bezierCurveTo(
        baseX + side * (w * 1.15),
        topY + len * 0.36,
        baseX + side * (w * 0.9),
        topY + len * 1.02,
        baseX - side * (w * 0.58),
        topY + len
      );
      ctx.quadraticCurveTo(baseX + side * (w * 0.15), topY + len * 0.72, baseX - side * (w * 0.55), topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) drawLockSheen(ctx, baseX + side * 1.6, topY + 2, topY + len - 2, side);
    } else if (style === 'long_tendrils') {
      // Flowing wavy chest-length cheek tendrils
      const len = isFront ? 46 : 30;
      const w = 6.2 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * (w * 0.55), topY);
      ctx.bezierCurveTo(
        baseX + side * (w * 0.9),
        topY + len * 0.28,
        baseX - side * (w * 0.3),
        topY + len * 0.6,
        baseX + side * (w * 0.8),
        topY + len * 0.86
      );
      ctx.quadraticCurveTo(baseX + side * 1.4, topY + len * 1.06, baseX - side * 2.0, topY + len);
      ctx.bezierCurveTo(
        baseX - side * (w * 0.6),
        topY + len * 0.72,
        baseX - side * (w * 0.95),
        topY + len * 0.35,
        baseX - side * (w * 0.55),
        topY
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) drawLockSheen(ctx, baseX + side * 0.4, topY, topY + len * 0.85, side);
    } else if (style === 'flared_flicks') {
      // Cheek-length locks flicking outward at the bottom
      const len = isFront ? 26 : 18;
      const w = 5.8 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * (w * 0.5), topY);
      ctx.bezierCurveTo(
        baseX + side * (w * 0.4),
        topY + len * 0.55,
        baseX + side * (w * 1.4),
        topY + len * 0.82,
        baseX + side * (w * 1.9),
        topY + len * 0.78
      );
      ctx.quadraticCurveTo(baseX + side * (w * 1.1), topY + len * 1.08, baseX - side * (w * 0.55), topY + len * 0.92);
      ctx.quadraticCurveTo(baseX - side * (w * 0.65), topY + len * 0.45, baseX - side * (w * 0.5), topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) drawLockSheen(ctx, baseX, topY, topY + len * 0.85, side);
    } else if (style === 'double_twists') {
      // Two delicate stacked twisted locks with tiny bead cuff
      const len = isFront ? 32 : 20;
      const w = 4.6 * widthScale;
      ctx.beginPath();
      ctx.moveTo(baseX - side * w, topY);
      ctx.quadraticCurveTo(baseX + side * (w * 1.1), topY + len * 0.42, baseX + side * 1.2, topY + len);
      ctx.quadraticCurveTo(baseX - side * (w * 0.5), topY + len * 0.58, baseX - side * w, topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.beginPath();
        ctx.moveTo(baseX - side * (w * 0.35), topY + 2);
        ctx.quadraticCurveTo(baseX + side * (w * 0.4), topY + len * 0.45, baseX - side * (w * 0.85), topY + len * 0.84);
        ctx.quadraticCurveTo(baseX - side * (w * 1.15), topY + len * 0.48, baseX - side * (w * 0.35), topY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ribbonHex;
        ctx.beginPath();
        ctx.arc(baseX + side * 0.8, topY + len * 0.72, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  ctx.restore();
  return true;
}

/**
 * Renders crown hair extensions (ahoge sprouts, top-knot buns, space buns, high side-tails,
 * braided crown halos, crest puffs). Uses 3/4 yaw bias (+X front, -X rear) so nothing sits
 * dead-center straight North/South.
 */
export function drawHairExtensions(a: HairExtensionArgs): boolean {
  const {
    ctx,
    style,
    m,
    hairHex,
    accentHex,
    inkHex,
    inkW,
    isFront,
    hasHat,
    parallaxX,
    parallaxY,
    finish,
    h,
    hairRig,
  } = a;
  if (style === 'none') return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const tieHex = isGrey ? '#8A929A' : accentHex;
  const topY = hairRig
    ? hairRig.anchors.extRootY
    : m.crownLocalY + (hasHat ? 2.5 : -0.5) + parallaxY * 0.25;
  const yawX = hairRig
    ? hairRig.anchors.extRootX
    : isFront
      ? 4.2 + parallaxX * 0.4
      : -9.5;
  const domeW = hairRig
    ? hairRig.anchors.crownHW
    : h.halfWidthAtY(m, m.crownLocalY + 18);

  const peekingStyles = new Set<HairExtensionStyleId>([
    'ahoge_sprout',
    'curly_cowlick',
    'high_side_tail',
    'twin_micro_tails',
  ]);
  // Respect unified HairRig hat fit (open bands allow all extensions; full hats tuck non-peeking styles)
  if (hairRig) {
    if (hairRig.extHatMode === 'tucked') return false;
  } else if (hasHat && !peekingStyles.has(style)) {
    return false;
  }

  const isUnderFullHat = hairRig
    ? hairRig.extHatMode === 'under_hat_peek'
    : hasHat;

  ctx.save();
  const grad = makeHairGrad(ctx, hairHex, topY - 24, topY + 12, h.shadeHex);
  ctx.fillStyle = grad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.88;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'ahoge_sprout') {
    const ax = isFront ? yawX * 0.7 : yawX * 0.75;
    const ay = hairRig ? topY + (isUnderFullHat ? 0 : 2.5) : hasHat ? topY - 12 : topY + 2;
    ctx.beginPath();
    ctx.moveTo(ax - 3.0, ay + 4);
    ctx.bezierCurveTo(ax - 1.5, ay - 14, ax + 14, ay - 20, ax + 15.5, ay - 11);
    ctx.quadraticCurveTo(ax + 8, ay - 13, ax + 3.2, ay + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax + 1.2, ay - 6);
    ctx.quadraticCurveTo(ax + 7.5, ay - 15, ax + 12.2, ay - 12.5);
    ctx.stroke();
  } else if (style === 'curly_cowlick') {
    const ax = yawX * 0.75;
    const ay = hairRig ? topY + (isUnderFullHat ? 0.5 : 3.5) : hasHat ? topY - 11 : topY + 3;
    ctx.beginPath();
    ctx.moveTo(ax - 3.5, ay + 3);
    ctx.bezierCurveTo(ax - 14, ay - 10, ax - 2, ay - 22, ax + 8.5, ay - 13.5);
    ctx.bezierCurveTo(ax + 15, ay - 8, ax + 9, ay + 1, ax + 3.5, ay - 3);
    ctx.bezierCurveTo(ax + 5, ay - 9, ax - 1, ay - 13, ax - 3.5, ay - 6.5);
    ctx.quadraticCurveTo(ax + 1, ay - 2, ax + 2.5, ay + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'top_knot_bun') {
    const bx = isFront ? yawX * 0.45 : yawX * 0.85;
    const by = topY - 6.5;
    ctx.fillStyle = makeHairGrad(ctx, hairHex, by - 11, by + 11, h.shadeHex);
    ctx.beginPath();
    ctx.ellipse(bx, by, 12.2, 9.8, isFront ? -0.1 : 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    ctx.strokeStyle = 'rgba(42, 24, 16, 0.2)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(bx, by + 1, 6.6, Math.PI * 0.9, Math.PI * 2.05);
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
    // Curved ribbon scrunchie tucked under bun base
    ctx.fillStyle = tieHex;
    ctx.lineWidth = inkW * 0.62;
    ctx.beginPath();
    ctx.ellipse(bx, by + 6.8, 7.6, 2.5, isFront ? -0.08 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'twin_mini_buns') {
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const bx = isFront
        ? side * (domeW * 0.64) + yawX * 0.45
        : side < 0
          ? -domeW * 0.78
          : domeW * 0.50;
      const by = topY + (isFront ? (isNear ? 1.5 : 3.0) : isNear ? 3.2 : 1.0);
      const br = isNear ? 9.1 : 7.0;
      ctx.fillStyle = makeHairGrad(ctx, hairHex, by - br, by + br, h.shadeHex);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.88;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.2)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.56, Math.PI * 0.85, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
      ctx.stroke();
      ctx.fillStyle = tieHex;
      ctx.lineWidth = inkW * 0.62;
      ctx.beginPath();
      ctx.ellipse(bx, by + br * 0.72, br * 0.56, 2.1, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'high_side_tail') {
    // Perched high on the rear-near side so it sweeps clearly across SE/SW & NE/NW!
    const side = isFront ? -1 : 1;
    const tx = isFront ? side * (domeW * 0.72) + 2.5 : domeW * 0.56;
    const ty =
      hairRig && isUnderFullHat
        ? hairRig.hatFit.rimYAtX(tx) - 1.0
        : topY + (hasHat ? 10 : 5);
    ctx.fillStyle = makeHairGrad(ctx, hairHex, ty - 8, ty + 32, h.shadeHex);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.bezierCurveTo(
      tx + side * 20,
      ty - 10,
      tx + side * 25,
      ty + 18,
      tx + side * 12,
      ty + 30
    );
    ctx.quadraticCurveTo(tx + side * 11, ty + 16, tx + side * 2, ty + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ribbon cuff
    ctx.fillStyle = tieHex;
    ctx.beginPath();
    ctx.arc(tx + side * 1.8, ty + 2.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'braid_crown_halo') {
    const segs = 7;
    const by = topY + 6.5;
    const shiftHalo = isFront ? yawX * 0.35 : -8.0;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const sx = shiftHalo + (-0.78 + t * 1.56) * domeW * (t > 0.5 && !isFront ? 0.85 : 1.0);
      const arch = Math.sin(t * Math.PI) * -5.2;
      ctx.fillStyle = i % 2 === 0 ? h.shadeHex(hairHex, 10) : hairHex;
      ctx.beginPath();
      ctx.ellipse(sx, by + arch, 6.2, 4.4, (t - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'twin_micro_tails') {
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const scale = isNear ? 1.04 : 0.8;
      const tx = isFront
        ? side * (domeW * 0.76) + yawX * 0.35
        : side < 0
          ? -domeW * 0.84
          : domeW * 0.56;
      const ty =
        hairRig && isUnderFullHat
          ? hairRig.hatFit.rimYAtX(tx) - 1.0
          : topY + (hasHat ? 13 : 8) + (isNear ? 1 : -1.5);
      ctx.fillStyle = makeHairGrad(ctx, hairHex, ty - 4, ty + 16, h.shadeHex);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + side * 13 * scale, ty - 2 * scale, tx + side * 15 * scale, ty + 11 * scale);
      ctx.quadraticCurveTo(tx + side * 6 * scale, ty + 11 * scale, tx, ty + 5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tieHex;
      ctx.beginPath();
      ctx.arc(tx + side * 1.0, ty + 2.2, 2.8 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'volume_crest') {
    // Cozy brushed-up cloud pompadour / volume puff biased along 3/4 heading
    const cx = yawX * 0.78;
    const cy = topY + 2;
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 5);
    ctx.bezierCurveTo(cx - 16, cy - 11, cx + 10, cy - 15, cx + 18, cy - 3);
    ctx.quadraticCurveTo(cx + 12, cy + 6, cx - 17, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 2, 11.5, Math.PI * 1.15, Math.PI * 1.82);
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
  } else if (style === 'ribbon_loop_puff') {
    // High half-up loop puff wrapped with a velvety ribbon bow on the 3/4 crown
    const bx = yawX * 0.82;
    const by = topY + 1;
    ctx.fillStyle = makeHairGrad(ctx, hairHex, by - 10, by + 8, h.shadeHex);
    ctx.beginPath();
    ctx.ellipse(bx - (isFront ? 5 : -5), by - 3.5, 9.2, 6.2, isFront ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tieHex;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(bx + s * 6.5, by + 1.5, 6.0, 3.8, s * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(bx, by + 1.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'cat_tuft_horns') {
    // Subtle fluffy hair tufts shaped like tiny pointed ears hugging the 3/4 crown curve
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const hx = isFront
        ? side * (domeW * 0.56) + yawX * 0.4
        : side < 0
          ? -domeW * 0.72
          : domeW * 0.46;
      const hy = topY + 5 + (isNear ? 0.8 : -1.2);
      const scale = isNear ? 1.04 : 0.82;
      ctx.fillStyle = makeHairGrad(ctx, hairHex, hy - 14, hy + 4, h.shadeHex);
      ctx.beginPath();
      ctx.moveTo(hx - side * 7.5 * scale, hy + 2);
      ctx.quadraticCurveTo(hx + side * (isNear ? 3 : 1) * scale, hy - 15.5 * scale, hx + side * 7.8 * scale, hy + 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
  return true;
}

/**
 * Renders hair clips, pins, ribbons, and botanical ornaments along the 3/4 parting/temple
 * (SE/SW) or rear nape/side-crown (NE/NW). Automatically clears full hat crowns cleanly.
 */
export function drawHairAccessories(a: HairAccessoryArgs): boolean {
  const {
    ctx,
    style,
    m,
    accessoryHex,
    inkHex,
    inkW,
    isFront,
    hasHat,
    parallaxX,
    parallaxY,
    finish,
    h,
    hairRig,
  } = a;
  if (style === 'none') return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const mainHex = isGrey ? '#CFD5DC' : accessoryHex;
  const creamHex = isGrey ? '#ECEFF2' : '#FAF3E7';
  const leafHex = isGrey ? '#8C949C' : '#6A9A68';

  const domeW = hairRig ? hairRig.anchors.crownHW : h.halfWidthAtY(m, m.crownLocalY + 24);
  // Pin cleanly to temple/hairline (or flush on curved hat cuff seam) with subtle elastic flutter only
  const ax = hairRig
    ? hairRig.anchors.accPinX
    : isFront
      ? domeW * 0.56 + parallaxX * 0.35
      : -domeW * 0.58;
  const ay = hairRig
    ? hairRig.anchors.accPinY + hairRig.motion.accBounceY
    : m.crownLocalY + (hasHat ? 30.5 : 21.5) + parallaxY * 0.25;
  const rot = hairRig
    ? hairRig.anchors.accRotRad + hairRig.motion.accFlutterRad
    : isFront
      ? -0.22
      : 0.18;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rot);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.72;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'pearl_pins') {
    ctx.strokeStyle = mainHex;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.56;
    for (const [px, py, r] of [
      [-5.5, 0, 2.7],
      [0, -0.4, 3.3],
      [5.5, 0, 2.7],
    ]) {
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(px - 0.8, py - 0.8, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'gold_barrettes') {
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-7.5, -3.5);
    ctx.lineTo(7.5, 3.5);
    ctx.moveTo(-7.5, 3.5);
    ctx.lineTo(7.5, -3.5);
    ctx.stroke();
    ctx.strokeStyle = mainHex;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (style === 'velvet_bow' || style === 'ribbon_tails') {
    if (style === 'ribbon_tails') {
      ctx.fillStyle = h.shadeHex(mainHex, -12);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.lineTo(s * 6.5, 13.5);
        ctx.lineTo(s * 2.2, 11.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.fillStyle = mainHex;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 6.5, 0, 6.2, 4.0, s * -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'daisy_clip') {
    const petals = 6;
    ctx.fillStyle = creamHex;
    for (let i = 0; i < petals; i++) {
      const ang = (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 4.4, Math.sin(ang) * 4.4, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = mainHex;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'star_pin') {
    ctx.fillStyle = mainHex;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 7.6 : 3.4;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-1.8, -1.8, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'crescent_clip') {
    ctx.fillStyle = mainHex;
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, Math.PI * 0.25, Math.PI * 1.75);
    ctx.quadraticCurveTo(-2.5, 0, Math.cos(Math.PI * 0.25) * 6.8, Math.sin(Math.PI * 0.25) * 6.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'cherry_clip') {
    ctx.strokeStyle = leafHex;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.quadraticCurveTo(-3.5, -2, -4.5, 2.5);
    ctx.moveTo(0, -6.5);
    ctx.quadraticCurveTo(3.5, -2, 4.5, 2.5);
    ctx.stroke();
    ctx.fillStyle = leafHex;
    ctx.beginPath();
    ctx.ellipse(3.6, -6.2, 3.6, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.6;
    ctx.fillStyle = isGrey ? '#8A929A' : '#C94B4B';
    for (const cx of [-4.4, 4.4]) {
      ctx.beginPath();
      ctx.arc(cx, 3.2, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(cx - 1.2, 1.9, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isGrey ? '#8A929A' : '#C94B4B';
    }
  } else if (style === 'mushroom_pin') {
    // Cozy cream stem + red/tinted spotted cap
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.roundRect(-2.6, 0, 5.2, 5.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#7D868E' : mainHex;
    ctx.beginPath();
    ctx.arc(0, 0.5, 6.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = creamHex;
    for (const [dx, dy, r] of [
      [-2.8, -2.5, 1.4],
      [2.6, -1.8, 1.2],
      [0.4, -4.4, 1.1],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'heart_clip') {
    ctx.fillStyle = mainHex;
    ctx.beginPath();
    ctx.moveTo(0, 6.2);
    ctx.bezierCurveTo(-8.5, 1.5, -7.8, -6.8, 0, -2.0);
    ctx.bezierCurveTo(7.8, -6.8, 8.5, 1.5, 0, 6.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-2.8, -1.8, 1.6, 0.9, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'claw_clip') {
    ctx.fillStyle = h.shadeHex(mainHex, -10);
    ctx.beginPath();
    ctx.roundRect(-8.5, -4.5, 17, 9, 4.2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.2;
    for (const x of [-4.8, -1.6, 1.6, 4.8]) {
      ctx.beginPath();
      ctx.moveTo(x, -3.5);
      ctx.lineTo(x, 3.8);
      ctx.stroke();
    }
  }

  ctx.restore();
  return true;
}
