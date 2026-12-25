/**
 * Hearth & Roast — Hand-Crafted Ligne Claire Wardrobe & Soft-Bend Bézier Arm Renderer
 *
 * Strictly enforces the 5 Anti-Plastic Wardrobe Constitution Rules:
 *   1. Worn Volume (breaks base mochi-bean silhouette — never flat stickers)
 *   2. Uniform Warm Espresso Ink (#2B1B17) matching the base body line weight
 *   3. Flat 2-Tone Cel + Crisp Cast Contact Shadows (zero soft airbrushed gradients)
 *   4. The 3-Mark Detail Rule (2–4 intentional ink ticks/stitches/buttons per piece)
 *   5. True 4-Angle Parity (dedicated NE/NW rear geometry) + Primary & Accent Dye Channels
 */

import {
  clamp,
  getGarmentLayerFlares,
  sampleCapsuleHalfWidth,
  type CapsuleGeometryMetrics,
} from './capsuleEngine';
import {
  evalQuadraticSeamPoint,
  offsetSeamSplineY,
  scaleSeamSplineSpanX,
} from './outfitSeams';
import type {
  ApronStyleId,
  ArmSleeveSeamAnchor,
  BezierArmGeometry,
  EyewearStyleId,
  FaceStyleId,
  FootwearStyleId,
  GarmentStyleId,
  HairBackStyleId,
  HairCrownStyleId,
  HairExtensionStyleId,
  HairFrontStyleId,
  HatStyleId,
  PropStyleId,
  QuadraticSeamSpline,
  ScarfOrBagStyleId,
  SleeveRule,
  WardrobeLayerFitContext,
} from './types';

export { sampleCapsuleHalfWidth };

/** Deterministic hex shade helper (pure, zero DOM) */
export function shadeHexColor(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = clamp(((num >> 16) & 255) + delta, 0, 255);
  const g = clamp(((num >> 8) & 255) + delta, 0, 255);
  const b = clamp((num & 255) + delta, 0, 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function spineOffsetAtY(m: CapsuleGeometryMetrics, y: number, spineBend: number): number {
  const u = clamp((m.bottomLocalY - y) / Math.max(1, m.bodyHeight), 0, 1);
  return spineBend * 13.5 * u * u;
}

/** Evaluates a point on a quadratic Bézier curve S -> C -> H at parameter t in [0,1] */
function evalQuad(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * sx + 2 * u * t * cx + t * t * hx,
    y: u * u * sy + 2 * u * t * cy + t * t * hy,
  };
}

/** Exact tangent angle on a quadratic Bézier curve at parameter t */
function evalQuadAngle(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  t: number
): number {
  const dx = 2 * (1 - t) * (cx - sx) + 2 * t * (hx - cx);
  const dy = 2 * (1 - t) * (cy - sy) + 2 * t * (hy - cy);
  return Math.atan2(dy, dx);
}

/** De Casteljau split of quadratic Bézier S -> C -> H at parameter t */
function splitQuad(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  t: number
) {
  const p01x = sx + (cx - sx) * t;
  const p01y = sy + (cy - sy) * t;
  const p12x = cx + (hx - cx) * t;
  const p12y = cy + (hy - cy) * t;
  const mx = p01x + (p12x - p01x) * t;
  const my = p01y + (p12y - p01y) * t;
  return {
    left: { sx, sy, cx: p01x, cy: p01y, hx: mx, hy: my },
    right: { sx: mx, sy: my, cx: p12x, cy: p12y, hx, hy },
    mid: { x: mx, y: my },
  };
}

/** Helper to draw a flat-filled + hard cel shadow + uniform ink rounded garment band wrapping the capsule */
function buildTorsoBandPath(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  yTop: number,
  yBot: number,
  flareTop: number,
  flareBot: number,
  spineBend: number,
  dipBot = 4.2,
  dipTop = 3.2
): void {
  const steps = 6;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = yTop + (yBot - yTop) * u;
    const flare = flareTop + (flareBot - flareTop) * u;
    const hw = sampleCapsuleHalfWidth(m, y) + flare;
    const cx = spineOffsetAtY(m, y, spineBend);
    if (i === 0) ctx.moveTo(cx + hw, y);
    else ctx.lineTo(cx + hw, y);
  }
  const botCx = spineOffsetAtY(m, yBot, spineBend);
  const botHw = sampleCapsuleHalfWidth(m, yBot) + flareBot;
  ctx.quadraticCurveTo(botCx, yBot + dipBot, botCx - botHw, yBot);
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const y = yTop + (yBot - yTop) * u;
    const flare = flareTop + (flareBot - flareTop) * u;
    const hw = sampleCapsuleHalfWidth(m, y) + flare;
    const cx = spineOffsetAtY(m, y, spineBend);
    ctx.lineTo(cx - hw, y);
  }
  const topCx = spineOffsetAtY(m, yTop, spineBend);
  const topHw = sampleCapsuleHalfWidth(m, yTop) + flareTop;
  ctx.quadraticCurveTo(topCx, yTop + dipTop, topCx + topHw, yTop);
  ctx.closePath();
}

function traceSeamSpline(
  ctx: CanvasRenderingContext2D,
  spline: QuadraticSeamSpline,
  moveFirst = true
): void {
  if (moveFirst) ctx.moveTo(spline.p0.x, spline.p0.y);
  ctx.quadraticCurveTo(spline.p1.x, spline.p1.y, spline.p2.x, spline.p2.y);
}

/** Builds a body-local upper garment path locked strictly between two shared 3-pt Bézier splines. */
function buildSeamLockedBandPath(
  ctx: CanvasRenderingContext2D,
  topSpline: QuadraticSeamSpline,
  botSpline: QuadraticSeamSpline,
  padX = 12
): void {
  const leftTopX = topSpline.p0.x - padX;
  const rightTopX = topSpline.p2.x + padX;
  const rightBotX = botSpline.p2.x + padX;
  const leftBotX = botSpline.p0.x - padX;
  ctx.beginPath();
  ctx.moveTo(leftTopX, topSpline.p0.y);
  ctx.quadraticCurveTo(topSpline.p1.x, topSpline.p1.y, rightTopX, topSpline.p2.y);
  ctx.lineTo(rightBotX, botSpline.p2.y);
  ctx.quadraticCurveTo(botSpline.p1.x, botSpline.p1.y, leftBotX, botSpline.p0.y);
  ctx.closePath();
}

function strokeInk(ctx: CanvasRenderingContext2D, ink: string, sw: number): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function strokeDetailMark(ctx: CanvasRenderingContext2D, ink: string, sw: number): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.15, sw * 0.62);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/**
 * Draws a smooth curved Ligne Claire crescent cel shadow inside the active clip region
 * using an isolated Path2D even-odd outer-minus-lit-oval path.
 * CRITICAL: Using Path2D preserves the caller's current canvas path across ctx.save()/ctx.restore()
 * so a subsequent strokeInk() always outlines the garment/hair/hat silhouette cleanly!
 */
function drawCurvedCrescentShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  shadowHex: string,
  litShiftX = -rx * 0.28,
  litShiftY = -ry * 0.08
): void {
  if (typeof Path2D === 'undefined') return;
  ctx.save();
  const crescentPath = new Path2D();
  crescentPath.rect(cx - rx * 3.4, cy - ry * 3.4, rx * 6.8, ry * 6.8);
  crescentPath.ellipse(
    cx + litShiftX,
    cy + litShiftY,
    rx * 1.0,
    ry * 1.04,
    -0.05,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = shadowHex;
  ctx.fill(crescentPath, 'evenodd');
  ctx.restore();
}

/** Builds a smooth closed capsule-ribbon polygon along quadratic Bézier sub-curve (rounded cap at start, clean cut at end) */
function buildBezierSleevePath(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  halfW: number
): void {
  const steps = 8;
  const leftPts: { x: number; y: number }[] = [];
  const rightPts: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = evalQuad(sx, sy, cx, cy, hx, hy, t);
    const ang = evalQuadAngle(sx, sy, cx, cy, hx, hy, t);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    leftPts.push({ x: pt.x + nx * halfW, y: pt.y + ny * halfW });
    rightPts.push({ x: pt.x - nx * halfW, y: pt.y - ny * halfW });
  }
  const startAng = evalQuadAngle(sx, sy, cx, cy, hx, hy, 0);
  ctx.beginPath();
  // Smooth rounded shoulder cap at t = 0
  ctx.arc(sx, sy, halfW, startAng + Math.PI * 0.5, startAng + Math.PI * 1.5, false);
  // Right edge from t = 0 -> 1
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(rightPts[i].x, rightPts[i].y);
  }
  // Clean flat/slightly rounded cuff edge at t = 1 (zero round-cap overshoot!)
  ctx.lineTo(leftPts[steps].x, leftPts[steps].y);
  // Left edge from t = 1 -> 0
  for (let i = steps - 1; i >= 0; i--) {
    ctx.lineTo(leftPts[i].x, leftPts[i].y);
  }
  ctx.closePath();
}

// ── 1. Soft-Bend Unified Quadratic Bézier Arm (L05 / L15) ──────────────────

export interface DrawBezierArmParams {
  curve: BezierArmGeometry;
  sleeveRule: SleeveRule;
  garmentHex: string;
  garmentAccentHex: string;
  woolHex: string;
  inkHex: string;
  inkWidth: number;
  isFar: boolean;
  /** Optional proportional arm capsule diameter matched to body archetype girth */
  armDiam?: number;
  /** Optional inherited armhole socket & sleeve cuff spline from L07b */
  armSleeve?: ArmSleeveSeamAnchor;
}

/**
 * Renders an entire arm as ONE continuous quadratic Bézier capsule (zero elbow seams!)
 * with hard 2-tone cel shadow and automatic Torso Garment sleeve inheritance:
 *   - bare:   full wool arm
 *   - short:  sleeve ends cleanly at exact t = 0.5 midpoint + rolled cuff + contact shadow
 *   - long:   sleeve wraps down to wrist (t = 0.80) + bare hand nub
 *   - cuffed: thick rolled cuff at t = 0.78 (with 2 knit ticks) + bare hand nub
 */
export function drawCuratedBezierArm(
  ctx: CanvasRenderingContext2D,
  p: DrawBezierArmParams
): void {
  const { curve, sleeveRule, inkHex, inkWidth, isFar } = p;
  const { shoulder: S, elbow: C, hand: H } = curve;
  const armDiam = p.armDiam ?? 15.0;
  const shadeDelta = isFar ? -20 : 0;
  const baseWool = shadeHexColor(p.woolHex, shadeDelta);
  const woolShadow = shadeHexColor(baseWool, -20);
  const sleeveFill = shadeHexColor(p.garmentHex, shadeDelta);
  const sleeveShadow = shadeHexColor(sleeveFill, -22);
  const cuffFill = shadeHexColor(p.garmentAccentHex, shadeDelta);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Single unified outer ink silhouette (guaranteed ZERO elbow seam and ZERO wrist sliver!)
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.quadraticCurveTo(C.x, C.y, H.x, H.y);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = armDiam + inkWidth * 2;
  ctx.stroke();

  // Base continuous bare wool fill
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.quadraticCurveTo(C.x, C.y, H.x, H.y);
  ctx.strokeStyle = baseWool;
  ctx.lineWidth = armDiam;
  ctx.stroke();

  // Subtle hard 2-tone cel underside shadow strictly inset within arm width
  ctx.beginPath();
  ctx.moveTo(S.x + 1.4, S.y + 1.5);
  ctx.quadraticCurveTo(C.x + 1.4, C.y + 1.5, H.x + 1.4, H.y + 1.5);
  ctx.strokeStyle = woolShadow;
  ctx.lineWidth = armDiam * 0.42;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(S.x - 1.4, S.y - 1.0);
  ctx.quadraticCurveTo(C.x - 1.4, C.y - 1.0, H.x - 1.4, H.y - 1.0);
  ctx.strokeStyle = baseWool;
  ctx.lineWidth = armDiam * 0.64;
  ctx.stroke();

  // Sleeve propagation from Torso Garment (L07) — sampled curved polygon (ZERO stray off-hand cap slivers!)
  if (sleeveRule !== 'bare') {
    const splitT = sleeveRule === 'short' ? 0.5 : sleeveRule === 'cuffed' ? 0.74 : 0.76;
    const sub = splitQuad(S.x, S.y, C.x, C.y, H.x, H.y, splitT);
    const sleeveHalfW = (sleeveRule === 'short' ? armDiam + 2.4 : armDiam + 1.6) * 0.5;
    const endAng = evalQuadAngle(S.x, S.y, C.x, C.y, H.x, H.y, splitT);

    // Subtle inset contact shadow right under sleeve edge strictly inside bare forearm width
    const shadowPt = evalQuad(S.x, S.y, C.x, C.y, H.x, H.y, Math.min(0.92, splitT + 0.045));
    ctx.save();
    ctx.translate(shadowPt.x, shadowPt.y);
    ctx.rotate(endAng - Math.PI * 0.5);
    ctx.fillStyle = shadeHexColor(baseWool, -28);
    ctx.fillRect(-armDiam * 0.42, -1.2, armDiam * 0.84, 2.8);
    ctx.restore();

    // Crisp sleeve polygon (rounded at shoulder, clean tangent cut at cuff)
    buildBezierSleevePath(
      ctx,
      sub.left.sx,
      sub.left.sy,
      sub.left.cx,
      sub.left.cy,
      sub.left.hx,
      sub.left.hy,
      sleeveHalfW
    );
    ctx.fillStyle = sleeveFill;
    ctx.fill();

    // Clipped hard cel shadow strip along underside of sleeve
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(sub.left.sx + 2.2, sub.left.sy + 2.0);
    ctx.quadraticCurveTo(
      sub.left.cx + 2.2,
      sub.left.cy + 2.0,
      sub.left.hx + 2.2,
      sub.left.hy + 2.0
    );
    ctx.strokeStyle = sleeveShadow;
    ctx.lineWidth = sleeveHalfW * 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sub.left.sx - 1.5, sub.left.sy - 1.2);
    ctx.quadraticCurveTo(
      sub.left.cx - 1.5,
      sub.left.cy - 1.2,
      sub.left.hx - 1.5,
      sub.left.hy - 1.2
    );
    ctx.strokeStyle = sleeveFill;
    ctx.lineWidth = sleeveHalfW * 1.15;
    ctx.stroke();
    ctx.restore();

    // Uniform espresso ink contour around sleeve polygon
    buildBezierSleevePath(
      ctx,
      sub.left.sx,
      sub.left.sy,
      sub.left.cx,
      sub.left.cy,
      sub.left.hx,
      sub.left.hy,
      sleeveHalfW
    );
    strokeInk(ctx, inkHex, inkWidth * 0.96);

    // Curved sleeve cuff seam anchored to L07b's shared sleeveCuff spline
    if (p.armSleeve) {
      const { cuff, socket } = p.armSleeve;
      ctx.beginPath();
      ctx.ellipse(socket.cx, socket.cy, socket.rx * 0.85, socket.ry * 0.72, socket.rotation, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.22)';
      ctx.lineWidth = Math.max(0.9, inkWidth * 0.45);
      ctx.stroke();

      ctx.beginPath();
      traceSeamSpline(ctx, cuff, true);
      strokeDetailMark(ctx, inkHex, inkWidth * 0.9);
    }

    // Cuff termination band seated flush at splitT
    ctx.save();
    ctx.translate(sub.mid.x, sub.mid.y);
    ctx.rotate(endAng - Math.PI * 0.5);
    if (sleeveRule === 'short') {
      const cw = sleeveHalfW * 1.06;
      ctx.beginPath();
      ctx.roundRect(-cw, -2.2, cw * 2, 4.4, 2.0);
      ctx.fillStyle = shadeHexColor(sleeveFill, -10);
      ctx.fill();
      strokeInk(ctx, inkHex, inkWidth * 0.84);
    } else if (sleeveRule === 'cuffed') {
      const cw = sleeveHalfW * 1.12;
      ctx.beginPath();
      ctx.roundRect(-cw, -3.2, cw * 2, 6.4, 2.6);
      ctx.fillStyle = cuffFill;
      ctx.fill();
      strokeInk(ctx, inkHex, inkWidth * 0.86);
      // 2 intentional knit/stitch marks (Rule 4)
      ctx.beginPath();
      ctx.moveTo(-cw * 0.42, -1.8);
      ctx.lineTo(-cw * 0.42, 1.8);
      ctx.moveTo(cw * 0.42, -1.8);
      ctx.lineTo(cw * 0.42, 1.8);
      strokeDetailMark(ctx, inkHex, inkWidth);
    } else {
      const cw = sleeveHalfW * 1.04;
      ctx.beginPath();
      ctx.roundRect(-cw, -1.9, cw * 2, 3.8, 1.8);
      ctx.fillStyle = sleeveShadow;
      ctx.fill();
      strokeInk(ctx, inkHex, inkWidth * 0.8);
    }
    ctx.restore();
  }

  ctx.restore();
}

// ── 2. Grounded Footwear (L02) ─────────────────────────────────────────────

export function drawCuratedFootwear(
  ctx: CanvasRenderingContext2D,
  style: FootwearStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  isFar: boolean
): void {
  if (style === 'none') return;
  const fill = shadeHexColor(primaryHex, isFar ? -20 : 0);
  const accent = shadeHexColor(accentHex, isFar ? -18 : 0);
  const toePull = isFront ? 13.8 : 12.6;
  const heelPull = isFront ? -9.6 : -10.2;

  ctx.save();
  // Grounded rounded shoe volume slightly wider than stub foot (Rule 1)
  ctx.beginPath();
  ctx.moveTo(heelPull, -1.6);
  ctx.bezierCurveTo(heelPull - 1.0, -12.6, toePull - 2.6, -12.0, toePull - 0.2, -3.0);
  ctx.quadraticCurveTo(toePull + 2.2, 2.2, toePull - 2.6, 4.6);
  ctx.lineTo(heelPull + 2.2, 4.6);
  ctx.quadraticCurveTo(heelPull - 1.0, 4.2, heelPull, -1.6);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Hard 2-tone cel sole shadow
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadeHexColor(fill, -26);
  ctx.fillRect(heelPull - 4, 0.8, toePull - heelPull + 10, 5.2);

  if (style === 'canvas_sneakers') {
    // Cream rubber sole + toe cap + 2 lace ticks
    ctx.fillStyle = '#F2E6D5';
    ctx.fillRect(heelPull - 4, 1.4, toePull - heelPull + 10, 4.4);
    ctx.beginPath();
    ctx.arc(toePull - 1.2, 0.4, 5.6, 0, Math.PI * 2);
    ctx.fillStyle = '#F2E6D5';
    ctx.fill();
    strokeDetailMark(ctx, inkHex, sw);
    // Accent side stripe
    ctx.fillStyle = accent;
    ctx.fillRect(heelPull + 2.5, -2.5, 9.0, 2.4);
  } else if (style === 'leather_loafers') {
    // Penny strap across vamp + darker sole
    ctx.fillStyle = accent;
    ctx.fillRect(heelPull - 4, 1.8, toePull - heelPull + 10, 4.0);
    ctx.beginPath();
    ctx.roundRect(heelPull + 5.5, -8.5, 9.5, 3.6, 1.4);
    ctx.fillStyle = shadeHexColor(fill, -22);
    ctx.fill();
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'cozy_ankle_boots') {
    // High rolled cuff collar + heel lug
    ctx.fillStyle = shadeHexColor(fill, -30);
    ctx.fillRect(heelPull - 4, 1.5, toePull - heelPull + 10, 4.2);
    ctx.beginPath();
    ctx.roundRect(heelPull + 0.5, -12.6, 16.5, 5.2, 2.4);
    ctx.fillStyle = accent;
    ctx.fill();
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'bare_wool_nubs') {
    // Ribbed wool sock cuff band
    ctx.fillStyle = accent;
    ctx.fillRect(heelPull + 0.5, -11.4, 15.5, 3.4);
  }
  ctx.restore();

  // Outer uniform espresso ink outline
  ctx.beginPath();
  ctx.moveTo(heelPull, -1.6);
  ctx.bezierCurveTo(heelPull - 1.0, -12.6, toePull - 2.6, -12.0, toePull - 0.2, -3.0);
  ctx.quadraticCurveTo(toePull + 2.2, 2.2, toePull - 2.6, 4.6);
  ctx.lineTo(heelPull + 2.2, 4.6);
  ctx.quadraticCurveTo(heelPull - 1.0, 4.2, heelPull, -1.6);
  ctx.closePath();
  strokeInk(ctx, inkHex, sw);

  // 2 intentional lace/stitch marks (Rule 4)
  if (style === 'canvas_sneakers' || style === 'cozy_ankle_boots') {
    ctx.beginPath();
    ctx.moveTo(2.0, -6.5);
    ctx.lineTo(5.6, -5.2);
    ctx.moveTo(4.2, -4.0);
    ctx.lineTo(7.4, -2.8);
    strokeDetailMark(ctx, inkHex, sw);
  }
  ctx.restore();
}

// ── 3. Torso Garments (L07) — Worn Volume Breaking Silhouette ─────────────

export function drawCuratedGarment(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: GarmentStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  spineBend: number,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const yNeck = fit ? fit.anchors.neckCollar.y : m.chestLocalY - 12;
  const yHem = fit ? fit.topHemY : m.bottomLocalY - 9;
  const cxNeck = fit ? fit.anchors.neckCollar.x - fit.anchors.torsoYawOffsetX * 0.72 : spineOffsetAtY(m, yNeck, spineBend);
  const cxHem = fit ? fit.anchors.garmentHem.x - fit.anchors.torsoYawOffsetX * 0.65 : spineOffsetAtY(m, yHem, spineBend);
  const gFlares = getGarmentLayerFlares(style);
  const flareTop = fit ? fit.garmentFlareTop : gFlares.top;
  const flareBot = fit ? fit.garmentFlareBot : gFlares.bot;
  const neckHW = (fit ? fit.anchors.neckCollar.halfW : sampleCapsuleHalfWidth(m, yNeck)) + flareTop;
  const hemHW = (fit ? sampleCapsuleHalfWidth(m, yHem) : sampleCapsuleHalfWidth(m, yHem)) + flareBot;
  const gHeight = Math.max(20, yHem - yNeck);
  const shadowHex = shadeHexColor(primaryHex, -22);

  // Proportional 3/4 facing axis shift derived from active body anchor width
  const dirShift = fit
    ? fit.anchors.torsoYawOffsetX
    : isFront
      ? neckHW * 0.2
      : -neckHW * 0.15;

  const polarity: 1 | -1 = fit ? fit.seamAnchors.curvePolarity : isFront ? 1 : -1;
  const tucked = Boolean(fit?.tucked);
  const collarSeam = fit
    ? scaleSeamSplineSpanX(fit.seamAnchors.collarAnchor, 12)
    : null;
  const waistSeam = fit
    ? scaleSeamSplineSpanX(
        fit.hasBottom
          ? fit.seamAnchors.masterWaistSeam
          : offsetSeamSplineY(fit.seamAnchors.masterWaistSeam, yHem - fit.seamAnchors.masterWaistSeam.p0.y),
        12
      )
    : null;

  ctx.save();
  // Cast contact shadow on bare bean or lower-body directly underneath L07b hem when untucked
  if (!tucked && waistSeam) {
    const shBot = offsetSeamSplineY(waistSeam, 4.8);
    const shTop = offsetSeamSplineY(waistSeam, -2.5);
    buildSeamLockedBandPath(ctx, shTop, shBot, 14);
    ctx.fillStyle = fit?.hasBottom ? 'rgba(43, 27, 23, 0.22)' : 'rgba(43, 27, 23, 0.16)';
    ctx.fill();
  }

  // Main upper-body torso locked between shared collarAnchor and masterWaistSeam
  if (collarSeam && waistSeam) {
    buildSeamLockedBandPath(ctx, collarSeam, waistSeam, 14);
  } else {
    buildTorsoBandPath(ctx, m, yNeck, yHem, flareTop, flareBot, spineBend, 5.5 * polarity, 3.6 * polarity);
  }
  ctx.fillStyle = primaryHex;
  ctx.fill();

  // Curved 2-tone Ligne Claire crescent shadow on torso (no straight vertical cut!)
  ctx.save();
  ctx.clip();
  const midY = (yNeck + yHem) * 0.5;
  drawCurvedCrescentShadow(
    ctx,
    cxHem,
    midY,
    hemHW + 4,
    gHeight * 0.72,
    shadowHex,
    -(hemHW * 0.34),
    -4
  );

  if (style === 'knit_sweater') {
    const ribH = clamp(gHeight * 0.17, 6.2, 9.5);
    // Ribbed bottom hem band sized to actual garment width
    ctx.fillStyle = accentHex;
    ctx.fillRect(cxHem - hemHW - 8, yHem - ribH, (hemHW + 8) * 2, ribH + 8);
    ctx.beginPath();
    ctx.moveTo(cxHem - hemHW - 4, yHem - ribH);
    ctx.quadraticCurveTo(cxHem + dirShift * 0.5, yHem - ribH * 0.3, cxHem + hemHW + 4, yHem - ribH);
    strokeDetailMark(ctx, inkHex, sw);

    // Rounded crewneck collar rim scaled proportionally to neckCollar.halfW
    const colRx = clamp(neckHW * 0.48, 15, 27);
    const colRy = clamp(gHeight * 0.145, 5.2, 8.2);
    ctx.beginPath();
    ctx.ellipse(cxNeck + dirShift * 0.85, yNeck + colRy * 0.38, colRx, colRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);

    // 3 intentional knit ribbing ticks aligned proportionally to 3/4 hem curve (Rule 4)
    ctx.beginPath();
    for (const frac of [-0.36, 0.02, 0.38]) {
      const rx = cxHem + dirShift * 0.45 + hemHW * frac;
      ctx.moveTo(rx, yHem - ribH * 0.72);
      ctx.lineTo(rx, yHem + 1.8);
    }
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'cafe_shirt') {
    if (isFront) {
      const placketTopX = cxNeck + dirShift * 1.05;
      const placketBotX = cxHem + dirShift * 0.96;
      // 3/4 shifted center placket + 2 crisp buttons
      ctx.beginPath();
      ctx.moveTo(placketTopX, yNeck + 5.5);
      ctx.lineTo(placketBotX, yHem + 3.5);
      strokeDetailMark(ctx, inkHex, sw);
      for (const frac of [0.34, 0.64]) {
        const bx = placketTopX + (placketBotX - placketTopX) * frac;
        const by = yNeck + gHeight * frac;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = accentHex;
        ctx.fill();
        strokeDetailMark(ctx, inkHex, sw);
      }
      // Asymmetric 3/4 folded café shirt collar flaps proportional to neckHW
      const flapOutL = neckHW * 0.42;
      const flapOutR = neckHW * 0.36;
      const flapDrop = clamp(gHeight * 0.25, 9.5, 14.5);
      ctx.beginPath();
      ctx.moveTo(placketTopX - flapOutL * 0.85, yNeck + 1);
      ctx.lineTo(placketTopX, yNeck + flapDrop * 0.54);
      ctx.lineTo(placketTopX - flapOutL * 0.46, yNeck + flapDrop);
      ctx.lineTo(placketTopX - flapOutL * 1.25, yNeck + flapDrop * 0.38);
      ctx.closePath();
      ctx.fillStyle = shadeHexColor(primaryHex, 6);
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.82);

      ctx.beginPath();
      ctx.moveTo(placketTopX + flapOutR * 0.8, yNeck + 1);
      ctx.lineTo(placketTopX, yNeck + flapDrop * 0.54);
      ctx.lineTo(placketTopX + flapOutR * 0.48, yNeck + flapDrop);
      ctx.lineTo(placketTopX + flapOutR * 1.15, yNeck + flapDrop * 0.38);
      ctx.closePath();
      ctx.fillStyle = shadeHexColor(primaryHex, 6);
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.82);
    } else {
      // Rear yoke seam curved around turning axis (Rule 5)
      const yokeY = yNeck + gHeight * 0.27;
      ctx.beginPath();
      ctx.moveTo(cxNeck - neckHW * 1.04, yokeY);
      ctx.quadraticCurveTo(cxNeck + dirShift * 0.85, yokeY + 4.2, cxNeck + neckHW * 1.04, yokeY - 0.8);
      strokeDetailMark(ctx, inkHex, sw);
    }
  } else if (style === 'open_cardigan') {
    if (isFront) {
      // Exposed inner accent tee scaled proportionally along 45° facing curve
      const teeHalfW = clamp(neckHW * 0.23, 8.2, 13.5);
      const teeCenterTopX = cxNeck + dirShift * 1.05;
      const teeCenterBotX = cxHem + dirShift * 0.96;
      ctx.beginPath();
      ctx.moveTo(teeCenterTopX - teeHalfW, yNeck - 2);
      ctx.lineTo(teeCenterTopX + teeHalfW, yNeck - 2);
      ctx.lineTo(teeCenterBotX + teeHalfW * 0.98, yHem + 10);
      ctx.lineTo(teeCenterBotX - teeHalfW * 1.02, yHem + 10);
      ctx.closePath();
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
      // 2 small cardigan buttons on far flap
      for (const frac of [0.42, 0.72]) {
        const by = yNeck + gHeight * frac;
        ctx.beginPath();
        ctx.arc(teeCenterTopX + teeHalfW + 4.2, by, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = '#3B2621';
        ctx.fill();
      }
      // Subtle stitched pocket strictly inside wider near flap
      const pkW = clamp(hemHW * 0.30, 10, 18);
      const pkLeft = Math.max(cxHem - hemHW * 0.80, teeCenterBotX - teeHalfW - pkW - 5.5);
      ctx.beginPath();
      ctx.moveTo(pkLeft, yHem - gHeight * 0.34);
      ctx.lineTo(pkLeft + pkW, yHem - gHeight * 0.34);
      strokeDetailMark(ctx, inkHex, sw);
    } else {
      const ribH = clamp(gHeight * 0.14, 5.5, 8.2);
      // Clean rear knit cardigan hem band + asymmetric back seam
      ctx.fillStyle = shadeHexColor(primaryHex, -12);
      ctx.fillRect(cxHem - hemHW - 6, yHem - ribH, (hemHW + 6) * 2, ribH + 8);
      ctx.beginPath();
      ctx.moveTo(cxHem - hemHW - 3, yHem - ribH);
      ctx.quadraticCurveTo(cxHem + dirShift * 0.85, yHem - ribH * 0.5, cxHem + hemHW + 3, yHem - ribH);
      strokeDetailMark(ctx, inkHex, sw);
    }
  } else if (style === 'chore_jacket') {
    if (isFront) {
      const seamTopX = cxNeck + dirShift * 1.05;
      const seamBotX = cxHem + dirShift * 0.96;
      // 3/4 shifted center seam + 3 espresso buttons
      ctx.beginPath();
      ctx.moveTo(seamTopX, yNeck + 5);
      ctx.lineTo(seamBotX, yHem + 6);
      strokeDetailMark(ctx, inkHex, sw);
      for (const frac of [0.28, 0.54, 0.78]) {
        const bx = seamTopX + (seamBotX - seamTopX) * frac;
        const by = yNeck + gHeight * frac;
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#3B2621';
        ctx.fill();
      }
      // 2 stitched patch pockets strictly inside garment silhouette (near wider, far foreshortened)
      const nearPkW = clamp(hemHW * 0.31, 11.5, 18.5);
      const farPkW = nearPkW * 0.80;
      const pkH = clamp(gHeight * 0.28, 10.5, 15.5);
      const pkY = yHem - pkH - clamp(gHeight * 0.14, 5, 8);
      const nearPkX = Math.max(cxHem - hemHW * 0.80, seamBotX - nearPkW - clamp(hemHW * 0.28, 10, 16));
      const farPkX = Math.min(cxHem + hemHW * 0.76 - farPkW, seamBotX + clamp(hemHW * 0.13, 5.5, 8.5));

      ctx.beginPath();
      ctx.roundRect(nearPkX, pkY, nearPkW, pkH, 2.4);
      ctx.fillStyle = shadeHexColor(primaryHex, -10);
      ctx.fill();
      strokeDetailMark(ctx, inkHex, sw);

      ctx.beginPath();
      ctx.roundRect(farPkX, pkY, farPkW, pkH, 2.4);
      ctx.fillStyle = shadeHexColor(primaryHex, -14);
      ctx.fill();
      strokeDetailMark(ctx, inkHex, sw);

      // Boxy canvas collar scaled proportionally to neckHW
      const colW = clamp(neckHW * 0.96, 30, 52);
      const colH = clamp(gHeight * 0.22, 8.5, 12);
      ctx.beginPath();
      ctx.roundRect(seamTopX - colW * 0.5, yNeck - 2, colW, colH, 3.2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
    } else {
      // Rear boxy shoulder yoke & 3/4-shifted center vent tick
      const yokeY = yNeck + gHeight * 0.29;
      ctx.beginPath();
      ctx.moveTo(cxNeck - neckHW * 1.04, yokeY);
      ctx.quadraticCurveTo(cxNeck + dirShift * 0.85, yokeY + 3.5, cxNeck + neckHW * 1.04, yokeY - 0.8);
      ctx.moveTo(cxHem + dirShift * 0.9, yHem - gHeight * 0.25);
      ctx.lineTo(cxHem + dirShift * 0.9, yHem + 4);
      strokeDetailMark(ctx, inkHex, sw);
    }
  }
  ctx.restore();

  // Final crisp uniform espresso ink along shared collarAnchor & (when untucked) masterWaistSeam
  if (collarSeam && waistSeam) {
    ctx.beginPath();
    traceSeamSpline(ctx, collarSeam, true);
    strokeInk(ctx, inkHex, sw);
    if (!tucked || !fit?.hasBottom) {
      ctx.beginPath();
      traceSeamSpline(ctx, waistSeam, true);
      strokeInk(ctx, inkHex, sw);
    }
  } else {
    buildTorsoBandPath(ctx, m, yNeck, yHem, flareTop, flareBot, spineBend, 5.5 * polarity, 3.6 * polarity);
    strokeInk(ctx, inkHex, sw);
  }
  ctx.restore();
}

// ── 4. Apron Overlay (L08) — Wraps Strictly Outside L07 Garment ───────────

export function drawCuratedApron(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: ApronStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  spineBend: number,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const yShoulder = fit ? fit.anchors.shoulderLine.y : m.chestLocalY - 12;
  const yBib = fit ? fit.anchors.chestCenter.y - (fit.anchors.waistLine.y - fit.anchors.chestCenter.y) * 0.82 : m.chestLocalY - 5;
  const yWaist = fit ? fit.anchors.waistLine.y : m.chestLocalY + 12;
  const yHem = fit ? fit.anchors.apronHem.y : m.bottomLocalY - 6;

  const cxWaist = fit ? fit.anchors.waistLine.x - fit.anchors.torsoYawOffsetX * 0.9 : spineOffsetAtY(m, yWaist, spineBend);
  const cxHem = fit ? fit.anchors.apronHem.x - fit.anchors.torsoYawOffsetX * 0.7 : spineOffsetAtY(m, yHem, spineBend);
  const topFlare = fit ? fit.apronSkirtTopFlare : 4.8;
  const botFlare = fit ? fit.apronSkirtBotFlare : 6.4;
  const bibHalfW = fit ? fit.apronBibHalfW : 21.5;
  const hasGarment = fit ? fit.hasGarment : false;
  const shadowHex = shadeHexColor(primaryHex, -22);
  const skirtSpan = Math.max(14, yHem - yWaist);

  ctx.save();

  if (isFront) {
    // Proportional 45° 3/4 facing shift (+X in SE, automatically mirrored to -X in SW)
    const frontShift = fit ? fit.anchors.torsoYawOffsetX : 7.5;
    const skirtTop = style === 'waist_bistro_apron' ? yWaist : yWaist - 2;
    const skirtTopW = (fit ? fit.anchors.waistLine.halfW : sampleCapsuleHalfWidth(m, skirtTop)) + topFlare;
    const skirtBotW = (fit ? fit.anchors.apronHem.halfW : sampleCapsuleHalfWidth(m, yHem)) + botFlare;

    // Contact shadow cast onto underlying garment / wool beneath apron hem & sides
    ctx.beginPath();
    ctx.moveTo(cxWaist - skirtTopW * 0.70, skirtTop + 2);
    ctx.lineTo(cxWaist + skirtTopW * 0.98, skirtTop + 2);
    ctx.lineTo(cxHem + skirtBotW * 0.98, yHem + 6.5);
    ctx.quadraticCurveTo(cxHem + frontShift, yHem + 11.2, cxHem - skirtBotW * 0.70, yHem + 6.5);
    ctx.closePath();
    ctx.fillStyle = hasGarment ? 'rgba(43, 27, 23, 0.22)' : 'rgba(43, 27, 23, 0.16)';
    ctx.fill();

    // Bib center shifted along 3/4 chest surface curve
    const bibCenterX = cxWaist + frontShift * 0.92;
    const bibLeft = Math.max(cxWaist - skirtTopW * 0.62, bibCenterX - bibHalfW);
    const bibRight = Math.min(cxWaist + skirtTopW * 0.88, bibCenterX + bibHalfW);
    const bibW = Math.max(20, bibRight - bibLeft);

    // Slim, gracefully curved apron shoulder straps anchored outside garment collar & shoulderLine
    if (style === 'full_bib_apron' || style === 'pinafore_cross_back') {
      const strapW = style === 'pinafore_cross_back' ? 4.8 : 3.6;
      const strapColor = style === 'pinafore_cross_back' ? primaryHex : accentHex;
      const nearAnchorX = bibLeft + strapW * 1.1;
      const farAnchorX = bibRight - strapW * 1.1;
      const shoulderSpread = (fit ? fit.anchors.shoulderLine.halfW + fit.garmentFlareTop : 28) * 0.56;
      const nearShoulderX = cxWaist - shoulderSpread;
      const farShoulderX = cxWaist + shoulderSpread + frontShift * 0.55;

      // Subtle strap drop shadow over underlying shirt/sweater
      if (hasGarment) {
        ctx.beginPath();
        ctx.moveTo(nearAnchorX + 1.2, yBib + 4);
        ctx.quadraticCurveTo(nearShoulderX + 0.5, yBib - 4, nearShoulderX + 1.2, yShoulder - 4);
        ctx.moveTo(farAnchorX + 1.2, yBib + 4);
        ctx.quadraticCurveTo(farShoulderX + 0.5, yBib - 4, farShoulderX + 1.2, yShoulder - 4);
        ctx.strokeStyle = 'rgba(43, 27, 23, 0.18)';
        ctx.lineWidth = strapW + sw * 1.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(nearAnchorX, yBib + 3);
      ctx.quadraticCurveTo((nearAnchorX + nearShoulderX) * 0.5 - 3, yBib - 4.5, nearShoulderX, yShoulder - 4.5);
      ctx.moveTo(farAnchorX, yBib + 3);
      ctx.quadraticCurveTo((farAnchorX + farShoulderX) * 0.5 + 2, yBib - 4.5, farShoulderX, yShoulder - 4.5);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = strapW + sw * 1.45;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = strapColor;
      ctx.lineWidth = strapW;
      ctx.stroke();
    }

    // Front bib wrapping cleanly over chest of underlying garment
    if (style !== 'waist_bistro_apron') {
      if (hasGarment) {
        ctx.beginPath();
        ctx.roundRect(bibLeft - 1.5, yBib + 1.8, bibW + 3, yWaist - yBib + 6.5, 5.0);
        ctx.fillStyle = 'rgba(43, 27, 23, 0.18)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.roundRect(bibLeft, yBib, bibW, yWaist - yBib + 6, 4.5);
      ctx.fillStyle = primaryHex;
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawCurvedCrescentShadow(
        ctx,
        bibCenterX,
        (yBib + yWaist) * 0.5,
        bibW * 0.56,
        Math.max(14, (yWaist - yBib) * 1.1),
        shadowHex,
        -bibW * 0.24,
        -2
      );
      ctx.restore();
      strokeInk(ctx, inkHex, sw);
    }

    // Main flared wrap skirt strictly outside underlying garment
    ctx.beginPath();
    ctx.moveTo(cxWaist - skirtTopW * 0.70, skirtTop);
    ctx.lineTo(cxWaist + skirtTopW * 0.98, skirtTop);
    ctx.lineTo(cxHem + skirtBotW * 0.98, yHem + 2.5);
    ctx.quadraticCurveTo(cxHem + frontShift, yHem + 8.5, cxHem - skirtBotW * 0.70, yHem + 2.5);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(
      ctx,
      cxHem + frontShift * 0.45,
      (skirtTop + yHem) * 0.5,
      skirtBotW * 0.95,
      skirtSpan * 0.95,
      shadowHex,
      -skirtBotW * 0.34,
      -3
    );
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    // Waistband tie strip anchored directly to shared masterWaistSeam polarity
    const waistSeam = fit?.seamAnchors.masterWaistSeam;
    if (waistSeam) {
      const bandTop = offsetSeamSplineY(scaleSeamSplineSpanX(waistSeam, 3.2), -2.6);
      const bandBot = offsetSeamSplineY(scaleSeamSplineSpanX(waistSeam, 3.2), 3.2);
      ctx.beginPath();
      traceSeamSpline(ctx, bandTop, true);
      ctx.lineTo(bandBot.p2.x, bandBot.p2.y);
      ctx.quadraticCurveTo(bandBot.p1.x, bandBot.p1.y, bandBot.p0.x, bandBot.p0.y);
      ctx.closePath();
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
    } else {
      ctx.beginPath();
      ctx.roundRect(cxWaist - skirtTopW * 0.72, skirtTop - 3, skirtTopW * 1.72, 5.8, 2.5);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
    }

    // Proportional stitched front pocket centered on the 3/4 facing apron panel
    const pkW = clamp(bibW * 0.56, 17, 27);
    const pkH = clamp(skirtSpan * 0.44, 11.5, 17.5);
    const pkX = bibCenterX - pkW * 0.45;
    const pkY = skirtTop + clamp(skirtSpan * 0.24, 6.5, 10.5);
    ctx.fillStyle = 'rgba(43, 27, 23, 0.16)';
    ctx.beginPath();
    ctx.roundRect(pkX + 1.5, pkY + 2.2, pkW, pkH, 3.0);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(pkX, pkY, pkW, pkH, 3.0);
    ctx.fillStyle = shadeHexColor(primaryHex, -8);
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);

    ctx.beginPath();
    ctx.moveTo(pkX + pkW * 0.16, pkY + pkH * 0.22);
    ctx.lineTo(pkX + pkW * 0.84, pkY + pkH * 0.22);
    ctx.moveTo(pkX + pkW * 0.5, pkY + pkH * 0.22);
    ctx.lineTo(pkX + pkW * 0.5, pkY + pkH * 0.82);
    strokeDetailMark(ctx, inkHex, sw);

    if (style !== 'waist_bistro_apron') {
      ctx.beginPath();
      ctx.arc(bibLeft + 4.4, yBib + 4, 2.0, 0, Math.PI * 2);
      ctx.arc(bibRight - 4.4, yBib + 4, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeDetailMark(ctx, inkHex, sw);
    }
  } else {
    // ── Dedicated Rear Geometry (NE / NW — Rule 5): Crossed X-Straps & Bow Wrapping Over L07 ──
    const hwWaist = (fit ? fit.anchors.waistLine.halfW : sampleCapsuleHalfWidth(m, yWaist)) + topFlare * 0.86;
    const hwHem = (fit ? fit.anchors.apronHem.halfW : sampleCapsuleHalfWidth(m, yHem)) + botFlare * 0.9;
    const rearAxisX = cxWaist + (fit ? fit.anchors.torsoYawOffsetX * 0.92 : -8.5);
    const strapSpanX = (fit ? fit.anchors.shoulderLine.halfW + fit.garmentFlareTop : hwWaist) * 0.62;

    if (style !== 'waist_bistro_apron') {
      ctx.lineCap = 'round';
      // Strap contact shadow over rear garment
      if (hasGarment) {
        ctx.beginPath();
        ctx.moveTo(cxWaist - strapSpanX + 1.2, yShoulder - 2.5);
        ctx.quadraticCurveTo(rearAxisX + 5, (yShoulder + yWaist) * 0.55, cxWaist + hwWaist * 0.48, yWaist + 2.2);
        ctx.moveTo(cxWaist + strapSpanX + 1.2, yShoulder - 2.5);
        ctx.quadraticCurveTo(rearAxisX - 1, (yShoulder + yWaist) * 0.55, cxWaist - hwWaist * 0.62, yWaist + 2.2);
        ctx.strokeStyle = 'rgba(43, 27, 23, 0.18)';
        ctx.lineWidth = 4.8 + sw * 1.45;
        ctx.stroke();
      }

      // Curved crossed X-straps meeting cleanly around rear turning axis
      ctx.beginPath();
      ctx.moveTo(cxWaist - strapSpanX, yShoulder - 3.5);
      ctx.quadraticCurveTo(rearAxisX + 4, (yShoulder + yWaist) * 0.55, cxWaist + hwWaist * 0.46, yWaist + 1);
      ctx.moveTo(cxWaist + strapSpanX, yShoulder - 3.5);
      ctx.quadraticCurveTo(rearAxisX - 2, (yShoulder + yWaist) * 0.55, cxWaist - hwWaist * 0.62, yWaist + 1);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 4.8 + sw * 1.45;
      ctx.stroke();

      ctx.strokeStyle = style === 'pinafore_cross_back' ? primaryHex : accentHex;
      ctx.lineWidth = 4.8;
      ctx.stroke();
    }

    // Rear wrap skirt clearing underlying garment cleanly
    ctx.beginPath();
    ctx.moveTo(cxWaist - hwWaist * 0.96, yWaist);
    ctx.lineTo(cxWaist + hwWaist * 0.96, yWaist);
    ctx.lineTo(cxHem + hwHem * 0.96, yHem + 2.5);
    ctx.quadraticCurveTo(rearAxisX, yHem + 7.5, cxHem - hwHem * 0.96, yHem + 2.5);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(
      ctx,
      cxHem,
      (yWaist + yHem) * 0.5,
      hwHem,
      skirtSpan * 0.9,
      shadowHex,
      -hwHem * 0.32,
      -3
    );
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    // Waist tie band anchored directly to shared masterWaistSeam polarity (arches UP in NE/NW)
    const rearWaistSeam = fit?.seamAnchors.masterWaistSeam;
    const bowAnchor = rearWaistSeam ? evalQuadraticSeamPoint(rearWaistSeam, 0.48) : null;
    if (rearWaistSeam) {
      const rTop = offsetSeamSplineY(scaleSeamSplineSpanX(rearWaistSeam, 3.0), -2.8);
      const rBot = offsetSeamSplineY(scaleSeamSplineSpanX(rearWaistSeam, 3.0), 3.2);
      ctx.beginPath();
      traceSeamSpline(ctx, rTop, true);
      ctx.lineTo(rBot.p2.x, rBot.p2.y);
      ctx.quadraticCurveTo(rBot.p1.x, rBot.p1.y, rBot.p0.x, rBot.p0.y);
      ctx.closePath();
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.88);
    } else {
      ctx.beginPath();
      ctx.roundRect(cxWaist - hwWaist * 0.98, yWaist - 3.0, hwWaist * 1.96, 6.0, 2.5);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.88);
    }

    // Tied rear bow scaled proportionally to waist width
    const bowScale = clamp(hwWaist / 44, 0.78, 1.18);
    const bx = bowAnchor ? bowAnchor.x : rearAxisX;
    const by = bowAnchor ? bowAnchor.y + 0.5 : yWaist + 0.5;
    ctx.beginPath();
    ctx.moveTo(bx - 2 * bowScale, by + 1);
    ctx.quadraticCurveTo(bx - 10 * bowScale, by + 10 * bowScale, bx - 13 * bowScale, by + 18 * bowScale);
    ctx.lineTo(bx - 6.5 * bowScale, by + 17 * bowScale);
    ctx.quadraticCurveTo(bx - 3.5 * bowScale, by + 9 * bowScale, bx, by + 3);
    ctx.moveTo(bx + 2 * bowScale, by + 1);
    ctx.quadraticCurveTo(bx + 10 * bowScale, by + 10 * bowScale, bx + 13 * bowScale, by + 18 * bowScale);
    ctx.lineTo(bx + 6.5 * bowScale, by + 17 * bowScale);
    ctx.quadraticCurveTo(bx + 3.5 * bowScale, by + 9 * bowScale, bx, by + 3);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);

    ctx.beginPath();
    ctx.ellipse(bx - 8.8 * bowScale, by - 1, 8.2 * bowScale, 4.5 * bowScale, -0.26, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);
    ctx.beginPath();
    ctx.ellipse(bx + 8.8 * bowScale, by - 1, 8.2 * bowScale, 4.5 * bowScale, 0.26, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);
    ctx.beginPath();
    ctx.roundRect(bx - 4.0 * bowScale, by - 4.0 * bowScale, 8.0 * bowScale, 8.0 * bowScale, 2.8);
    ctx.fillStyle = shadeHexColor(accentHex, -12);
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);
  }
  ctx.restore();
}

// ── 5. Neckwear / Scarf / Satchel (L09) — Always Over L07 & L08 Straps ────

export function drawCuratedScarfOrBag(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: ScarfOrBagStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  spineBend: number,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const yNeck = fit ? fit.anchors.neckCollar.y + 2 : m.chestLocalY - 10;
  const cxNeck = fit ? fit.anchors.neckCollar.x - fit.anchors.torsoYawOffsetX * 0.72 : spineOffsetAtY(m, yNeck, spineBend);
  // Strictly clears active garment top flare AND apron bib/straps underneath
  const hwNeck = fit ? fit.neckWrapHalfW : sampleCapsuleHalfWidth(m, yNeck) + 4.5;
  const hScale = fit ? fit.anchors.heightScale : 1;
  const shadowHex = shadeHexColor(primaryHex, -22);
  const underLayerShadow = fit && (fit.hasGarment || fit.hasAnyApron) ? 'rgba(43, 27, 23, 0.22)' : 'rgba(43, 27, 23, 0.16)';

  ctx.save();
  if (style === 'chunky_knit_scarf') {
    const dirShift = fit ? fit.anchors.torsoYawOffsetX * 0.72 : isFront ? 5.5 : -5.5;
    const bandH = clamp(12.2 * hScale, 10.5, 14.5);

    // Contact shadow cast underneath scarf onto garment/apron bib/straps
    ctx.beginPath();
    ctx.roundRect(cxNeck - hwNeck * 0.96, yNeck - 2.5, hwNeck * 1.92, bandH + 7.5, 9.0);
    ctx.fillStyle = underLayerShadow;
    ctx.fill();

    // Hanging draped tail shifted toward facing side & scaled to torso height
    if (isFront) {
      const tailW = clamp(hwNeck * 0.30, 11.5, 16.5);
      const tailLen = clamp(27 * hScale, 22, 34);
      const tx = cxNeck + hwNeck * 0.24;
      ctx.beginPath();
      ctx.moveTo(tx, yNeck + bandH * 0.42);
      ctx.quadraticCurveTo(tx + tailW * 0.96, yNeck + bandH * 0.42, tx + tailW, yNeck + bandH * 0.42 + tailLen);
      ctx.quadraticCurveTo(tx + tailW * 0.48, yNeck + bandH * 0.42 + tailLen + 3, tx + 1, yNeck + bandH * 0.42 + tailLen);
      ctx.quadraticCurveTo(tx - 1, yNeck + bandH * 0.42 + tailLen * 0.5, tx, yNeck + bandH * 0.42);
      ctx.closePath();
      ctx.fillStyle = shadeHexColor(primaryHex, -10);
      ctx.fill();
      strokeInk(ctx, inkHex, sw);
      // 3 fringe ticks at tail bottom
      ctx.beginPath();
      for (const f of [0.28, 0.52, 0.76]) {
        const fx = tx + tailW * f;
        ctx.moveTo(fx, yNeck + bandH * 0.42 + tailLen + 1.4);
        ctx.lineTo(fx, yNeck + bandH * 0.42 + tailLen + 6.0);
      }
      strokeDetailMark(ctx, inkHex, sw);
    }

    // Thick cozy knit ring anchored to shared collarAnchor polarity (down in front, up in back)
    const scarfCollar = fit?.seamAnchors.collarAnchor;
    if (scarfCollar) {
      const sTop = offsetSeamSplineY(scaleSeamSplineSpanX(scarfCollar, Math.max(2, hwNeck - scarfCollar.p2.x + cxNeck)), -3.0);
      const sBot = offsetSeamSplineY(scaleSeamSplineSpanX(scarfCollar, Math.max(2, hwNeck - scarfCollar.p2.x + cxNeck)), bandH - 3.0);
      ctx.beginPath();
      traceSeamSpline(ctx, sTop, true);
      ctx.lineTo(sBot.p2.x, sBot.p2.y);
      ctx.quadraticCurveTo(sBot.p1.x, sBot.p1.y, sBot.p0.x, sBot.p0.y);
      ctx.closePath();
    } else {
      const polar = isFront ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cxNeck - hwNeck * 0.95, yNeck - 3);
      ctx.quadraticCurveTo(cxNeck + dirShift * 0.5, yNeck - 3 + polar * 5, cxNeck + hwNeck * 0.95, yNeck - 3);
      ctx.lineTo(cxNeck + hwNeck * 0.99, yNeck + bandH - 3);
      ctx.quadraticCurveTo(cxNeck + dirShift * 0.5, yNeck + bandH - 3 + polar * 7, cxNeck - hwNeck * 0.99, yNeck + bandH - 3);
      ctx.closePath();
    }
    ctx.fillStyle = primaryHex;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, cxNeck, yNeck + 3, hwNeck, bandH + 4, shadowHex, -hwNeck * 0.34, -3);
    // Accent woven stripe proportional to neck wrap width
    const stW = clamp(hwNeck * 0.34, 12, 20);
    ctx.fillStyle = accentHex;
    ctx.fillRect(cxNeck + dirShift - stW * 1.1, yNeck + bandH * 0.44, stW, 4.8);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    // 3 intentional knit fold ticks scaled to wrap width (Rule 4)
    ctx.beginPath();
    for (const frac of [-0.34, 0.02, 0.34]) {
      const fx = cxNeck + dirShift * 0.65 + hwNeck * frac;
      ctx.moveTo(fx - 1.5, yNeck - 2);
      ctx.lineTo(fx + 1.2, yNeck + bandH - 4);
    }
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'cafe_neckerchief') {
    const polar = fit ? fit.seamAnchors.curvePolarity : isFront ? 1 : -1;
    const knotX = cxNeck + (fit ? fit.anchors.torsoYawOffsetX * (isFront ? 1.1 : 0.9) : isFront ? 11.0 : -7.0);
    // Contact shadow over garment/apron underneath
    ctx.beginPath();
    ctx.moveTo(cxNeck - hwNeck * 0.90, yNeck - 2.5);
    ctx.quadraticCurveTo(knotX, yNeck + 14 * polar, cxNeck + hwNeck * 0.90, yNeck - 2.5);
    ctx.lineTo(cxNeck + hwNeck * 0.88, yNeck + 5.5);
    ctx.quadraticCurveTo(knotX, yNeck + 5.5 + 14 * polar, cxNeck - hwNeck * 0.88, yNeck + 5.5);
    ctx.closePath();
    ctx.fillStyle = underLayerShadow;
    ctx.fill();

    // Tight folded collar band wrapping cleanly outside garment + apron
    ctx.beginPath();
    ctx.moveTo(cxNeck - hwNeck * 0.90, yNeck - 4);
    ctx.quadraticCurveTo(knotX, yNeck + 10 * polar, cxNeck + hwNeck * 0.90, yNeck - 4);
    ctx.lineTo(cxNeck + hwNeck * 0.88, yNeck + 3.5);
    ctx.quadraticCurveTo(knotX, yNeck + 3.5 + 12 * polar, cxNeck - hwNeck * 0.88, yNeck + 3.5);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw);

    const kScale = clamp(hwNeck / 48, 0.82, 1.18);
    if (isFront) {
      // Knotted front neckerchief ends shifted along facing side
      ctx.beginPath();
      ctx.moveTo(knotX - 2 * kScale, yNeck + 9);
      ctx.lineTo(knotX - 9 * kScale, yNeck + 22 * kScale);
      ctx.lineTo(knotX - 1.5 * kScale, yNeck + 20 * kScale);
      ctx.lineTo(knotX + 1.5 * kScale, yNeck + 12 * kScale);
      ctx.lineTo(knotX + 7 * kScale, yNeck + 23 * kScale);
      ctx.lineTo(knotX + 12 * kScale, yNeck + 19 * kScale);
      ctx.lineTo(knotX + 3 * kScale, yNeck + 9);
      ctx.closePath();
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
      // Central knot
      ctx.beginPath();
      ctx.arc(knotX, yNeck + 9, 4.4 * kScale, 0, Math.PI * 2);
      ctx.fillStyle = primaryHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.85);
    } else {
      // Rear crisp triangular bandana flap proportional to neck width & offset to turning axis (Rule 5)
      const flapHW = clamp(hwNeck * 0.44, 16, 26);
      ctx.beginPath();
      ctx.moveTo(knotX - flapHW, yNeck - 1);
      ctx.lineTo(knotX + flapHW, yNeck - 1);
      ctx.lineTo(knotX - 1, yNeck + 22 * kScale);
      ctx.closePath();
      ctx.fillStyle = primaryHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw);
      ctx.beginPath();
      ctx.arc(knotX - 0.5, yNeck + 12 * kScale, 2.2 * kScale, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
    }
  } else if (style === 'crossbody_satchel') {
    const yHip = fit ? fit.anchors.hipLine.y : m.bottomLocalY - 22;
    const cxHip = fit ? fit.anchors.hipLine.x - fit.anchors.torsoYawOffsetX * 0.75 : spineOffsetAtY(m, yHip, spineBend);
    const hipWrapHW = fit ? fit.hipWrapHalfW : sampleCapsuleHalfWidth(m, yHip);
    const pScale = clamp(hipWrapHW / 48, 0.82, 1.18);

    // Contact shadow for strap crossing over garment & apron
    ctx.beginPath();
    ctx.moveTo(cxNeck - hwNeck * 0.72 + 1.4, yNeck - 4.5);
    ctx.lineTo(cxHip + hipWrapHW * 0.74 + 1.4, yHip - 2.5);
    ctx.strokeStyle = underLayerShadow;
    ctx.lineWidth = 5.6 + sw * 1.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Diagonal thick leather strap over garment & apron
    ctx.beginPath();
    ctx.moveTo(cxNeck - hwNeck * 0.72, yNeck - 6);
    ctx.lineTo(cxHip + hipWrapHW * 0.74, yHip - 4);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 5.6 + sw * 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = shadeHexColor(primaryHex, -12);
    ctx.lineWidth = 5.6;
    ctx.stroke();

    // Hip pouch breaks cleanly outside torso + garment + apron silhouette
    const pouchW = 23 * pScale;
    const pouchH = 19 * pScale;
    const pouchX = cxHip + (isFront ? hipWrapHW * 0.64 : hipWrapHW * 0.50);
    ctx.beginPath();
    ctx.roundRect(pouchX - pouchW * 0.5, yHip - 6, pouchW, pouchH, 4.5);
    ctx.fillStyle = primaryHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw);
    // Flap + brass buckle
    ctx.beginPath();
    ctx.roundRect(pouchX - pouchW * 0.5, yHip - 6, pouchW, pouchH * 0.53, 3.5);
    ctx.fillStyle = shadeHexColor(primaryHex, 10);
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.85);
    ctx.beginPath();
    ctx.roundRect(pouchX - 2.6 * pScale, yHip + pouchH * 0.08, 5.2 * pScale, 4.6 * pScale, 1.0);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeDetailMark(ctx, inkHex, sw);
  }
  ctx.restore();
}

// ── 6. 3+1 Modular Hair System (L03 / L10 / L12 / L13) ────────────────────

/** L03 Back Hair — trailing volume behind torso/shoulders, anchored to crownTop & napeLine */
export function drawCuratedHairBack(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: HairBackStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const topY = (fit ? fit.anchors.crownTop.y : m.crownLocalY) - 3.6;
  const cheekW = (fit ? fit.anchors.headWidth * 0.5 : m.cheekHalfW) + 4.4;
  const napeY = fit ? fit.anchors.napeLine.y : m.faceLocalY + 23;
  // Tapered hem heights scaled to bodyHeight so coat, scarf, and rear apron bow stay readable across all archetypes
  const hemY =
    style === 'short_nape'
      ? napeY + 2
      : style === 'long_flow'
        ? (fit ? fit.anchors.hipLine.y : m.bottomLocalY - 22)
        : (fit ? fit.anchors.shoulderLine.y + (fit.anchors.waistLine.y - fit.anchors.shoulderLine.y) * 0.55 : m.faceLocalY + 35);
  const shadowHex = shadeHexColor(primaryHex, -22);

  ctx.save();
  if (style === 'low_ponytail') {
    const tx = isFront ? -cheekW * 0.78 : -cheekW * 0.44;
    const ty = napeY + 2;

    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.bezierCurveTo(cheekW * 0.84, topY, cheekW * 1.05, topY + (napeY - topY) * 0.34, cheekW * 0.96, napeY - 4);
    ctx.quadraticCurveTo(cheekW * 0.32, napeY + 5, tx + 4, napeY + 3);
    ctx.quadraticCurveTo(-cheekW * 0.68, napeY + 4, -cheekW * 0.98, napeY - 5);
    ctx.bezierCurveTo(-cheekW * 1.06, topY + (napeY - topY) * 0.34, -cheekW * 0.84, topY, 0, topY);
    ctx.closePath();
    ctx.fillStyle = isFront ? shadowHex : primaryHex;
    ctx.fill();

    if (!isFront) {
      ctx.save();
      ctx.clip();
      drawCurvedCrescentShadow(
        ctx,
        -2,
        (topY + napeY) * 0.5,
        cheekW * 0.92,
        (napeY - topY) * 0.54,
        shadowHex,
        -cheekW * 0.30,
        -6
      );
      ctx.restore();
    }
    strokeInk(ctx, inkHex, sw);

    if (!isFront) {
      ctx.beginPath();
      ctx.moveTo(cheekW * 0.38, napeY - 11);
      ctx.quadraticCurveTo(cheekW * 0.08, napeY - 2, tx + 7, ty - 3);
      ctx.moveTo(-cheekW * 0.58, topY + (napeY - topY) * 0.32);
      ctx.quadraticCurveTo(-cheekW * 0.64, napeY - 8, tx - 5, ty - 2);
      strokeDetailMark(ctx, inkHex, sw);
    }

    const tailScale = clamp(cheekW / 44, 0.84, 1.16);
    const swing = (isFront ? -5.0 : -3.5) * tailScale;
    ctx.beginPath();
    ctx.moveTo(tx - 5.5 * tailScale, ty - 2);
    ctx.bezierCurveTo(
      tx - 14.5 * tailScale + swing * 0.4,
      ty + 12 * tailScale,
      tx - 12.5 * tailScale + swing,
      ty + 25 * tailScale,
      tx + swing * 0.5,
      ty + 29 * tailScale
    );
    ctx.bezierCurveTo(
      tx + 12.5 * tailScale + swing * 0.3,
      ty + 25 * tailScale,
      tx + 13.5 * tailScale,
      ty + 12 * tailScale,
      tx + 5.5 * tailScale,
      ty - 2
    );
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, tx + swing * 0.3, ty + 14 * tailScale, 12.5 * tailScale, 16 * tailScale, shadowHex, -4.5, -2.5);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    ctx.beginPath();
    ctx.ellipse(tx, ty + 0.5, 6.8 * tailScale, 3.4 * tailScale, isFront ? -0.18 : 0.14, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);
  } else {
    const flowShift = isFront ? -cheekW * 0.088 : -cheekW * 0.10;
    const lowerW = style === 'long_flow' ? cheekW * 0.84 : cheekW * 0.96;
    const upperMidY = topY + Math.max(18, (hemY - topY) * 0.34);

    ctx.beginPath();
    ctx.moveTo(flowShift * 0.25, topY);
    ctx.bezierCurveTo(
      cheekW * 0.82,
      topY,
      cheekW * 1.05,
      upperMidY,
      lowerW * 0.98 + flowShift * 0.35,
      hemY - 7
    );
    ctx.quadraticCurveTo(
      lowerW * 0.72 + flowShift * 0.4,
      hemY + 5,
      lowerW * 0.34 + flowShift * 0.5,
      hemY + 2
    );
    ctx.quadraticCurveTo(
      flowShift * 0.65,
      hemY + 8,
      -lowerW * 0.44 + flowShift * 0.45,
      hemY + 2
    );
    ctx.quadraticCurveTo(
      -lowerW * 0.86 + flowShift * 0.25,
      hemY + 5,
      -lowerW * 1.02 + flowShift * 0.2,
      hemY - 7
    );
    ctx.bezierCurveTo(-cheekW * 1.08, upperMidY, -cheekW * 0.84, topY, flowShift * 0.25, topY);
    ctx.closePath();
    ctx.fillStyle = isFront ? shadowHex : primaryHex;
    ctx.fill();

    if (!isFront) {
      ctx.save();
      ctx.clip();
      drawCurvedCrescentShadow(
        ctx,
        flowShift * 0.2,
        (topY + hemY) * 0.5,
        cheekW * 0.92,
        (hemY - topY) * 0.55,
        shadowHex,
        -cheekW * 0.30,
        -6
      );
      ctx.restore();
    }
    strokeInk(ctx, inkHex, sw);

    if (!isFront) {
      ctx.beginPath();
      ctx.moveTo(-lowerW * 0.44 + flowShift * 0.3, hemY - 12);
      ctx.quadraticCurveTo(-lowerW * 0.48 + flowShift * 0.4, hemY - 5, -lowerW * 0.46 + flowShift * 0.5, hemY + 1);
      ctx.moveTo(flowShift * 0.4, hemY - 14);
      ctx.quadraticCurveTo(flowShift * 0.55, hemY - 5, flowShift * 0.7, hemY + 4);
      ctx.moveTo(lowerW * 0.38 + flowShift * 0.3, hemY - 11);
      ctx.quadraticCurveTo(lowerW * 0.42 + flowShift * 0.35, hemY - 4, lowerW * 0.44 + flowShift * 0.4, hemY + 1);
      strokeDetailMark(ctx, inkHex, sw);
    }
  }
  ctx.restore();
}

/** L10 Base Crown / Side Cap — wraps top dome & temples behind bangs and under headwear */
export function drawCuratedHairCrown(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: HairCrownStyleId | undefined,
  primaryHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  hasHat: boolean,
  hasBackHair = false,
  fit?: WardrobeLayerFitContext
): void {
  if (!style || style === 'none') return;
  const crownTopY = fit ? fit.anchors.crownTop.y : m.crownLocalY;
  const faceY = fit ? fit.anchors.faceCenter.y : m.faceLocalY;
  const browY = fit ? fit.anchors.browLine.y : m.faceLocalY - 11.2;
  const headH = fit ? fit.anchors.headHeight : Math.max(40, faceY - crownTopY + 22);
  const topY = crownTopY - (hasHat ? 0.5 : 4.0);
  const w = (fit ? fit.anchors.headWidth * 0.5 : m.cheekHalfW) + (hasHat ? 2.4 : 4.2);
  const sideDrop = style === 'short_crop' ? faceY + headH * 0.1 : faceY + headH * 0.28;
  const shadowHex = shadeHexColor(primaryHex, -22);
  const partX = fit ? -Math.abs(fit.anchors.faceYawOffsetX) * 0.75 : -5.5;

  ctx.save();
  if (!isFront) {
    if (hasBackHair) {
      if (!hasHat) {
        ctx.beginPath();
        ctx.moveTo(partX - 6, topY + headH * 0.18);
        ctx.quadraticCurveTo(partX - 11, topY + headH * 0.32, partX - 9, topY + headH * 0.44);
        ctx.moveTo(partX + 11, topY + headH * 0.18);
        ctx.quadraticCurveTo(partX + 16, topY + headH * 0.32, partX + 14, topY + headH * 0.42);
        strokeDetailMark(ctx, inkHex, sw);
      }
      ctx.restore();
      return;
    }

    const backHem =
      style === 'short_crop'
        ? faceY + headH * 0.24
        : style === 'cozy_bob'
          ? faceY + headH * 0.42
          : faceY + headH * 0.35;
    const rearShift = -w * 0.085;
    ctx.beginPath();
    ctx.moveTo(rearShift * 0.2, topY);
    ctx.bezierCurveTo(w * 0.85, topY, w * 1.05, topY + headH * 0.32, w * 1.0, backHem - 4);
    if (style === 'curly_puff') {
      ctx.quadraticCurveTo(w * 0.52 + rearShift * 0.3, backHem + 6, rearShift * 0.5, backHem + 3);
      ctx.quadraticCurveTo(-w * 0.55 + rearShift * 0.3, backHem + 6, -w * 1.02, backHem - 4);
    } else if (style === 'wavy_shag') {
      ctx.quadraticCurveTo(w * 0.6 + rearShift * 0.3, backHem + 8, w * 0.22 + rearShift * 0.4, backHem);
      ctx.quadraticCurveTo(rearShift * 0.5, backHem + 9, -w * 0.28 + rearShift * 0.4, backHem);
      ctx.quadraticCurveTo(-w * 0.64 + rearShift * 0.2, backHem + 8, -w * 1.02, backHem - 4);
    } else {
      ctx.quadraticCurveTo(rearShift * 0.4, backHem + 7, -w * 1.02, backHem - 4);
    }
    ctx.bezierCurveTo(-w * 1.06, topY + headH * 0.32, -w * 0.85, topY, rearShift * 0.2, topY);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(
      ctx,
      rearShift * 0.2,
      (topY + backHem) * 0.5,
      w * 0.92,
      (backHem - topY) * 0.54,
      shadowHex,
      -w * 0.30,
      -5
    );
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    if (!hasHat) {
      ctx.beginPath();
      ctx.moveTo(partX - 6, topY + headH * 0.17);
      ctx.quadraticCurveTo(partX - 10, topY + headH * 0.30, partX - 8, topY + headH * 0.40);
      ctx.moveTo(partX + 12, topY + headH * 0.18);
      ctx.quadraticCurveTo(partX + 17, topY + headH * 0.32, partX + 15, topY + headH * 0.42);
      strokeDetailMark(ctx, inkHex, sw);
    }
  } else {
    // Front 3/4 view: forehead arch centered on faceYawOffsetX, leaving eyes & cheeks exposed across all archetypes
    const archShift = fit ? fit.anchors.faceYawOffsetX * 0.95 : 7.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.96, sideDrop + 2);
    ctx.bezierCurveTo(-w * 1.08, topY + headH * 0.30, -w * 0.80, topY, 0, topY);
    ctx.bezierCurveTo(w * 0.78, topY, w * 1.06, topY + headH * 0.28, w * 0.94, sideDrop - 4);
    ctx.quadraticCurveTo(w * 0.84, sideDrop + 1, w * 0.82, faceY - 3);
    ctx.quadraticCurveTo(w * 0.58, browY - 4, archShift, browY - 6);
    ctx.quadraticCurveTo(-w * 0.44, browY - 3, -w * 0.68, faceY - 1);
    ctx.quadraticCurveTo(-w * 0.74, sideDrop + 6, -w * 0.96, sideDrop + 2);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(
      ctx,
      0,
      (topY + sideDrop) * 0.48,
      w * 0.92,
      (sideDrop - topY) * 0.58,
      shadowHex,
      -w * 0.32,
      -4
    );
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
  }
  ctx.restore();
}

/** L12 Front Fringe / Bangs — SE/SW only, anchored cleanly to browLine & crownTop/hatRim */
export function drawCuratedHairFront(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: HairFrontStyleId,
  primaryHex: string,
  inkHex: string,
  sw: number,
  hasHat: boolean,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const crownTopY = fit ? fit.anchors.crownTop.y : m.crownLocalY;
  const hatRimY = fit ? fit.anchors.hatRim.y : m.crownLocalY + 10;
  const topY = hasHat ? hatRimY - 4 : crownTopY;
  const w = (fit ? fit.anchors.headWidth * 0.5 : m.cheekHalfW) + 2.8;
  const browY = fit ? fit.anchors.browLine.y : m.faceLocalY - 11.2;
  const partX = fit ? fit.anchors.faceYawOffsetX * 0.9 : 6.8;
  const shadowHex = shadeHexColor(primaryHex, -22);

  ctx.save();
  // Cast soft contact shadow onto forehead under bangs (Rule 3)
  ctx.fillStyle = 'rgba(43, 27, 23, 0.14)';
  ctx.beginPath();
  ctx.ellipse(partX * 0.45, browY + 3.0, w * 0.70, 5.2, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  if (style === 'curtain_bangs') {
    ctx.moveTo(-w * 0.88, browY + 10.5);
    ctx.quadraticCurveTo(-w * 0.86, topY + 5, partX * 0.35, topY + 3.5);
    ctx.quadraticCurveTo(w * 0.84, topY + 5, w * 0.86, browY + 6.5);
    ctx.quadraticCurveTo(w * 0.46, browY + 4.5, partX, browY - 4.5);
    ctx.quadraticCurveTo(-w * 0.24, browY + 6.5, -w * 0.88, browY + 10.5);
  } else if (style === 'blunt_fringe') {
    ctx.moveTo(-w * 0.86, browY + 2.5);
    ctx.quadraticCurveTo(-w * 0.84, topY + 4, partX * 0.35, topY + 3);
    ctx.quadraticCurveTo(w * 0.84, topY + 4, w * 0.85, browY + 1.2);
    ctx.quadraticCurveTo(partX * 0.5, browY + 4.8, -w * 0.86, browY + 2.5);
  } else if (style === 'side_swept') {
    ctx.moveTo(-w * 0.88, browY + 8.5);
    ctx.quadraticCurveTo(-w * 0.82, topY + 4, partX * 0.3, topY + 3);
    ctx.quadraticCurveTo(w * 0.84, topY + 4, w * 0.86, browY + 4.2);
    ctx.quadraticCurveTo(w * 0.38, browY + 3.8, -w * 0.06, browY - 4.2);
    ctx.quadraticCurveTo(-w * 0.46, browY + 7, -w * 0.88, browY + 8.5);
  } else {
    ctx.moveTo(-w * 0.85, browY + 6.0);
    ctx.quadraticCurveTo(-w * 0.82, topY + 4, partX * 0.35, topY + 3);
    ctx.quadraticCurveTo(w * 0.82, topY + 4, w * 0.84, browY + 3.8);
    ctx.quadraticCurveTo(w * 0.48, browY + 3.2, partX + 4.5, browY - 3.2);
    ctx.lineTo(partX - 1.2, browY + 3.8);
    ctx.lineTo(partX - 7.5, browY - 3.2);
    ctx.quadraticCurveTo(-w * 0.36, browY + 4.8, -w * 0.85, browY + 6.0);
  }
  ctx.closePath();
  ctx.fillStyle = primaryHex;
  ctx.fill();

  ctx.save();
  ctx.clip();
  drawCurvedCrescentShadow(
    ctx,
    0,
    (topY + browY) * 0.5,
    w * 0.88,
    Math.max(12, browY - topY + 8),
    shadowHex,
    -w * 0.30,
    -3
  );
  ctx.restore();
  strokeInk(ctx, inkHex, sw);

  if (!hasHat) {
    ctx.beginPath();
    ctx.moveTo(partX - w * 0.34, topY + 9);
    ctx.quadraticCurveTo(partX - w * 0.42, browY - 4, partX - w * 0.44, browY + 2);
    ctx.moveTo(partX + w * 0.14, topY + 9);
    ctx.quadraticCurveTo(partX + w * 0.21, browY - 4, partX + w * 0.23, browY + 1);
    strokeDetailMark(ctx, inkHex, sw);
  }
  ctx.restore();
}

/** L13 Hair Extension — top bun, high ponytail, twin puffs, or ahoge tuft (auto-hidden under L14 Headwear) */
export function drawCuratedHairExtension(
  ctx: CanvasRenderingContext2D,
  style: HairExtensionStyleId | undefined,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  fit?: WardrobeLayerFitContext
): void {
  if (!style || style === 'none') return;
  const shadowHex = shadeHexColor(primaryHex, -22);
  const s = fit ? clamp(fit.anchors.headWidth / 82, 0.84, 1.18) : 1;

  ctx.save();
  ctx.scale(s, s);
  if (style === 'top_messy_bun') {
    const bx = isFront ? -5.5 : -6.5;
    ctx.beginPath();
    ctx.ellipse(bx, 1, 10.2, 4.2, isFront ? -0.1 : 0.1, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);
    ctx.beginPath();
    ctx.arc(bx, -10.2, 13.2, 0, Math.PI * 2);
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, bx, -10.2, 13.2, 13.2, shadowHex, -4.6, -2.0);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    ctx.beginPath();
    ctx.arc(bx - 1.5, -10.8, 5.0, 0.3, Math.PI * 1.4);
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'high_ponytail') {
    const px = isFront ? -20 : -11;
    ctx.beginPath();
    ctx.moveTo(px, -4);
    ctx.bezierCurveTo(px - 22, -12, px - 28, 12, px - 14, 24);
    ctx.quadraticCurveTo(px - 6, 16, px + 4, 2);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, px - 10, 8, 16, 18, shadowHex, -6, -3);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    ctx.beginPath();
    ctx.arc(px, -2, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);
  } else if (style === 'twin_puffs') {
    const puffs = isFront
      ? [
          { x: -25, y: 2.5, r: 11.2, tx: -16.5 },
          { x: 19.5, y: 1.5, r: 10.2, tx: 12.5 },
        ]
      : [
          { x: -25.5, y: 2.2, r: 11.2, tx: -17.0 },
          { x: 18.0, y: 1.8, r: 10.0, tx: 11.5 },
        ];
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = primaryHex;
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawCurvedCrescentShadow(ctx, p.x, p.y, p.r, p.r, shadowHex, -3.8, -1.6);
      ctx.restore();
      strokeInk(ctx, inkHex, sw);
      ctx.beginPath();
      ctx.arc(p.tx, p.y + 4, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw * 0.78);
    }
  } else if (style === 'ahoge_tuft') {
    const ax = isFront ? 4.0 : -5.0;
    ctx.beginPath();
    ctx.moveTo(ax - 2, 2);
    ctx.bezierCurveTo(ax - 12, -16, ax + 6, -24, ax + 14, -12);
    ctx.bezierCurveTo(ax + 4, -14, ax - 1, -7, ax + 4, 2);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw);
  }
  ctx.restore();
}

// ── 7. Headwear (L14) — Layer-Aware Volume Sitting Over L10/L12 Hair ───────

export function drawCuratedHeadwear(
  ctx: CanvasRenderingContext2D,
  style: HatStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  crownHalfW: number,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  // Expands cleanly over underlying hair when worn, and matches archetype headWidth without double-scaling
  const hw = fit ? fit.hatRimHalfW : crownHalfW + 8.5;
  const hScale = fit ? clamp(fit.anchors.headHeight / 58, 0.85, 1.18) : 1;
  const shadowHex = shadeHexColor(primaryHex, -22);
  const dirShift = isFront ? hw * 0.13 : -hw * 0.13;
  const rimShadowAlpha = fit?.hasHairUnderHat ? 0.2 : 0.15;

  ctx.save();
  // Cast contact shadow directly below hat rim onto hair/forehead (Rule 3)
  ctx.fillStyle = `rgba(43, 27, 23, ${rimShadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(dirShift * 0.25, 17 * hScale, hw * 0.96, 6.2 * hScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (style === 'pom_beanie') {
    const domeTop = -22 * hScale;
    const cuffY = 5 * hScale;
    const cuffH = 13.5 * hScale;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.88, 12 * hScale);
    ctx.bezierCurveTo(-hw * 0.96, domeTop, hw * 0.96, domeTop, hw * 0.88, 12 * hScale);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, 0, -4 * hScale, hw * 0.88, 20 * hScale, shadowHex, -hw * 0.28, -4);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    const peakX = isFront ? -hw * 0.11 : -hw * 0.14;
    ctx.beginPath();
    ctx.moveTo(peakX - hw * 0.24, -10 * hScale);
    ctx.quadraticCurveTo(peakX - hw * 0.38, -1 * hScale, -hw * 0.48, 8 * hScale);
    ctx.moveTo(peakX + 1, -13 * hScale);
    ctx.quadraticCurveTo(peakX + dirShift * 0.45, -3 * hScale, dirShift * 0.6, 7 * hScale);
    ctx.moveTo(peakX + hw * 0.28, -10 * hScale);
    ctx.quadraticCurveTo(peakX + hw * 0.44, -1 * hScale, hw * 0.52, 8 * hScale);
    strokeDetailMark(ctx, inkHex, sw);

    ctx.beginPath();
    ctx.roundRect(-hw * 0.98, cuffY, hw * 1.96, cuffH, 6.5);
    ctx.fillStyle = shadeHexColor(primaryHex, -6);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, 0, cuffY + cuffH * 0.5, hw * 0.96, cuffH * 0.82, shadowHex, -hw * 0.30, -2);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    ctx.beginPath();
    for (const rx of [-hw * 0.46 + dirShift * 0.35, dirShift * 0.65, hw * 0.50 + dirShift * 0.35]) {
      ctx.moveTo(rx, cuffY + 2.2);
      ctx.lineTo(rx, cuffY + cuffH - 2.0);
    }
    strokeDetailMark(ctx, inkHex, sw);

    const pomX = isFront ? -hw * 0.12 : -hw * 0.15;
    const pomR = clamp(hw * 0.21, 7.6, 10.6);
    ctx.beginPath();
    ctx.arc(pomX, -18.5 * hScale, pomR, 0, Math.PI * 2);
    const pomHex = accentHex === primaryHex ? '#F2E6D5' : accentHex;
    ctx.fillStyle = pomHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, pomX, -18.5 * hScale, pomR, pomR, shadeHexColor(pomHex, -20), -pomR * 0.36, -pomR * 0.18);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
  } else if (style === 'newsboy_cap') {
    if (isFront) {
      ctx.beginPath();
      ctx.ellipse(hw * 0.24, 16.5 * hScale, hw * 0.80, 7.0 * hScale, 0.10, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      strokeInk(ctx, inkHex, sw);
    } else {
      ctx.beginPath();
      ctx.ellipse(hw * 0.30, 13.5 * hScale, hw * 0.56, 5.2 * hScale, -0.14, 0, Math.PI * 2);
      ctx.fillStyle = shadeHexColor(accentHex, -12);
      ctx.fill();
      strokeInk(ctx, inkHex, sw);
    }
    ctx.beginPath();
    ctx.moveTo(-hw * 0.96, 14 * hScale);
    ctx.bezierCurveTo(-hw * 1.12, -16 * hScale, hw * 1.12, -16 * hScale, hw * 0.96, 14 * hScale);
    ctx.quadraticCurveTo(dirShift * 0.4, (isFront ? 19 : 16) * hScale, -hw * 0.96, 14 * hScale);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, 0, 2 * hScale, hw * 0.96, 18 * hScale, shadowHex, -hw * 0.28, -4);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    const btnX = dirShift * 0.65;
    ctx.beginPath();
    ctx.moveTo(btnX - hw * 0.26, -5 * hScale);
    ctx.quadraticCurveTo(btnX - hw * 0.42, 4 * hScale, btnX - hw * 0.46, 14 * hScale);
    ctx.moveTo(btnX + hw * 0.26, -5 * hScale);
    ctx.quadraticCurveTo(btnX + hw * 0.40, 4 * hScale, btnX + hw * 0.44, 14 * hScale);
    strokeDetailMark(ctx, inkHex, sw);
    ctx.beginPath();
    ctx.arc(btnX, -6.5 * hScale, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeDetailMark(ctx, inkHex, sw);
  } else if (style === 'bucket_hat') {
    const brimShift = isFront ? hw * 0.10 : -hw * 0.085;
    ctx.beginPath();
    ctx.moveTo(-hw * 1.20 + brimShift * 0.4, 18.5 * hScale);
    ctx.quadraticCurveTo(brimShift, 26 * hScale, hw * 1.22 + brimShift * 0.5, 19 * hScale);
    ctx.lineTo(hw * 0.82, 7 * hScale);
    ctx.lineTo(-hw * 0.82, 7 * hScale);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, brimShift * 0.3, 16 * hScale, hw * 1.05, 12 * hScale, shadowHex, -hw * 0.30, -2);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);

    ctx.beginPath();
    ctx.moveTo(-hw * 0.84, 10 * hScale);
    ctx.lineTo(-hw * 0.72, -10 * hScale);
    ctx.quadraticCurveTo(brimShift * 0.3, -16 * hScale, hw * 0.72, -10 * hScale);
    ctx.lineTo(hw * 0.84, 10 * hScale);
    ctx.quadraticCurveTo(brimShift * 0.3, 14 * hScale, -hw * 0.84, 10 * hScale);
    ctx.closePath();
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, 0, -2 * hScale, hw * 0.82, 16 * hScale, shadowHex, -hw * 0.28, -3);
    ctx.fillStyle = accentHex;
    ctx.fillRect(-hw, 5.5 * hScale, hw * 2, 4.8 * hScale);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
  } else if (style === 'baker_beret') {
    ctx.save();
    ctx.translate(isFront ? -2.8 : -2.2, 2 * hScale);
    ctx.rotate(isFront ? -0.12 : 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 2 * hScale, hw * 1.06, 13.5 * hScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = primaryHex;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCurvedCrescentShadow(ctx, 0, 2 * hScale, hw * 1.02, 13.5 * hScale, shadowHex, -hw * 0.30, -3);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    const stemX = isFront ? 2.5 : -2.5;
    ctx.beginPath();
    ctx.moveTo(stemX, -11 * hScale);
    ctx.lineTo(stemX + (isFront ? 2.5 : -2.5), -16 * hScale);
    strokeInk(ctx, inkHex, sw);
    ctx.beginPath();
    ctx.moveTo(-hw * 0.78, 12 * hScale);
    ctx.quadraticCurveTo(0, 16 * hScale, hw * 0.78, 12 * hScale);
    strokeDetailMark(ctx, inkHex, sw);
    ctx.restore();
  }
  ctx.restore();
}

// ── 8. Face Fallback & Eyewear (L11 — SE / SW Only) ───────────────────────

export function drawCuratedFaceFallback(
  ctx: CanvasRenderingContext2D,
  style: FaceStyleId,
  inkHex: string
): void {
  if (style === 'none') return;
  // 3/4 foreshortened eye placement matching live expressive face
  const nearX = -11.4;
  const farX = 9.6;
  const mouthX = 0.8;

  ctx.save();
  // Soft rosy blush ovals positioned cleanly beneath eyewear frames
  ctx.fillStyle = 'rgba(224, 132, 118, 0.42)';
  ctx.beginPath();
  ctx.ellipse(nearX - 4.2, 6.4, 5.4, 3.0, 0, 0, Math.PI * 2);
  ctx.ellipse(farX + 4.0, 6.4, 4.8, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = inkHex;
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Eyes (far eye slightly foreshortened horizontally for true 3/4 read)
  if (style === 'happy_beam') {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(nearX, 0.5, 3.9, Math.PI * 1.12, Math.PI * 1.88);
    ctx.moveTo(farX - 3.6, 0.5);
    ctx.arc(farX, 0.5, 3.6, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (style === 'sleepy_rest') {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(nearX - 3.8, 0.2);
    ctx.quadraticCurveTo(nearX, 2.6, nearX + 3.8, 0.2);
    ctx.moveTo(farX - 3.4, 0.2);
    ctx.quadraticCurveTo(farX, 2.6, farX + 3.4, 0.2);
    ctx.stroke();
  } else if (style === 'wink_cheer') {
    ctx.beginPath();
    ctx.ellipse(nearX, -0.5, 2.6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(farX, 0.5, 3.6, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(nearX, -0.5, 2.6, 3.3, 0, 0, Math.PI * 2);
    ctx.ellipse(farX, -0.5, 2.3, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny brows
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(nearX - 3.6, -7.8);
  ctx.lineTo(nearX + 2.8, -8.5);
  ctx.moveTo(farX - 2.6, -8.5);
  ctx.lineTo(farX + 3.2, -7.8);
  ctx.stroke();

  // Mouth shifted subtly toward facing side
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (style === 'sip_o') {
    ctx.arc(mouthX, 7.2, 2.5, 0, Math.PI * 2);
  } else if (style === 'calm_focus' || style === 'blush_shy') {
    ctx.moveTo(mouthX - 3.6, 6.8);
    ctx.quadraticCurveTo(mouthX, 8.5, mouthX + 3.6, 6.8);
  } else {
    ctx.moveTo(mouthX - 4.6, 5.8);
    ctx.quadraticCurveTo(mouthX, 10.2, mouthX + 4.6, 5.8);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCuratedEyewear(
  ctx: CanvasRenderingContext2D,
  style: EyewearStyleId,
  primaryHex: string,
  accentHex: string,
  sw: number
): void {
  if (style === 'none') return;
  // Scaled down & raised slightly so frames cleanly encircle 3/4 eyes without touching blush cheeks or smile
  const nearX = -11.4;
  const farX = 9.6;
  const cy = -1.6;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === 'round_wireframes') {
    const nearRx = 6.1;
    const nearRy = 5.7;
    const farRx = 5.3;
    const farRy = 5.5;

    // Near lens
    ctx.beginPath();
    ctx.ellipse(nearX, cy, nearRx, nearRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(242, 230, 213, 0.16)';
    ctx.fill();
    strokeInk(ctx, primaryHex, Math.max(1.7, sw * 0.74));

    // Far foreshortened lens
    ctx.beginPath();
    ctx.ellipse(farX, cy, farRx, farRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(242, 230, 213, 0.16)';
    ctx.fill();
    strokeInk(ctx, primaryHex, Math.max(1.7, sw * 0.74));

    // Bridge + asymmetric 3/4 temple arms
    ctx.beginPath();
    ctx.moveTo(nearX + nearRx, cy - 0.6);
    ctx.quadraticCurveTo((nearX + farX) * 0.5, cy - 2.6, farX - farRx, cy - 0.6);
    ctx.moveTo(nearX - nearRx, cy - 0.9);
    ctx.lineTo(nearX - nearRx - 6.0, cy - 1.8);
    ctx.moveTo(farX + farRx, cy - 0.9);
    ctx.lineTo(farX + farRx + 3.2, cy - 1.5);
    strokeInk(ctx, primaryHex, Math.max(1.5, sw * 0.68));
  } else if (style === 'tortoiseshell_frames') {
    const lenses = [
      { cx: nearX, w: 13.4, h: 10.2 },
      { cx: farX, w: 11.6, h: 9.8 },
    ];
    for (const l of lenses) {
      ctx.beginPath();
      ctx.roundRect(l.cx - l.w * 0.5, cy - l.h * 0.5, l.w, l.h, 3.6);
      ctx.fillStyle = 'rgba(242, 230, 213, 0.14)';
      ctx.fill();
      strokeInk(ctx, primaryHex, Math.max(2.3, sw * 0.98));
    }
    ctx.beginPath();
    ctx.moveTo(nearX + 6.7, cy - 1.2);
    ctx.lineTo(farX - 5.8, cy - 1.2);
    ctx.moveTo(nearX - 6.7, cy - 1.4);
    ctx.lineTo(nearX - 12.2, cy - 2.2);
    strokeInk(ctx, primaryHex, Math.max(2.0, sw * 0.86));
    // 2 tiny accent corner pins
    ctx.fillStyle = accentHex;
    ctx.fillRect(nearX - 5.8, cy - 3.6, 1.9, 1.9);
    ctx.fillRect(farX + 3.6, cy - 3.4, 1.9, 1.9);
  } else if (style === 'half_rim_reading') {
    const lenses = [
      { cx: nearX, w: 13.0, h: 8.8 },
      { cx: farX, w: 11.2, h: 8.6 },
    ];
    for (const l of lenses) {
      ctx.beginPath();
      ctx.roundRect(l.cx - l.w * 0.5, cy - l.h * 0.45, l.w, l.h, 3.2);
      ctx.fillStyle = 'rgba(242, 230, 213, 0.18)';
      ctx.fill();
      strokeInk(ctx, accentHex, 1.15);
      // Bold top brow bar only
      ctx.beginPath();
      ctx.moveTo(l.cx - l.w * 0.52, cy - l.h * 0.44);
      ctx.lineTo(l.cx + l.w * 0.52, cy - l.h * 0.44);
      strokeInk(ctx, primaryHex, Math.max(2.2, sw * 0.92));
    }
    ctx.beginPath();
    ctx.moveTo(nearX + 6.5, cy - 1.6);
    ctx.lineTo(farX - 5.6, cy - 1.6);
    ctx.moveTo(nearX - 6.5, cy - 1.8);
    ctx.lineTo(nearX - 11.8, cy - 2.4);
    strokeInk(ctx, primaryHex, Math.max(1.7, sw * 0.74));
  }
  ctx.restore();
}

// ── 9. Held Props (L04 Off-Hand / L16 Main-Hand) ──────────────────────────

export function drawCuratedProp(
  ctx: CanvasRenderingContext2D,
  style: PropStyleId,
  inkHex: string,
  sw: number
): void {
  if (style === 'none') return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === 'ceramic_latte_mug') {
    // Handle
    ctx.beginPath();
    ctx.arc(8.5, -5.5, 4.8, -Math.PI * 0.45, Math.PI * 0.45);
    strokeInk(ctx, inkHex, sw + 1.6);
    ctx.strokeStyle = '#F2E6D5';
    ctx.lineWidth = Math.max(1.6, sw * 0.7);
    ctx.stroke();
    // Mug body
    ctx.beginPath();
    ctx.roundRect(-8.5, -13, 17, 15.5, 3.8);
    ctx.fillStyle = '#F2E6D5';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#DBCAB4';
    ctx.fillRect(2.5, -14, 10, 20);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    // Latte rim
    ctx.beginPath();
    ctx.ellipse(0, -12.6, 8.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7A5442';
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.8);
    // 2 crisp steam curls (Rule 4)
    ctx.beginPath();
    ctx.moveTo(-2.5, -17);
    ctx.quadraticCurveTo(-5.5, -21, -2.5, -25);
    ctx.moveTo(2.8, -16.5);
    ctx.quadraticCurveTo(5.8, -20.5, 2.8, -24.5);
    strokeDetailMark(ctx, '#F2E6D5', sw * 1.15);
  } else if (style === 'wooden_serving_tray') {
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 9.5, 3.2);
    ctx.fillStyle = '#B88454';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#996A3F';
    ctx.fillRect(-24, 0.2, 48, 6);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    // Top rim edge + 1 tiny cup resting on tray
    ctx.beginPath();
    ctx.moveTo(-20, -2.0);
    ctx.lineTo(20, -2.0);
    strokeDetailMark(ctx, inkHex, sw);
    ctx.beginPath();
    ctx.roundRect(-5, -14.5, 10.5, 9.2, 2.2);
    ctx.fillStyle = '#F2E6D5';
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);
  } else if (style === 'espresso_pitcher') {
    // Handle
    ctx.beginPath();
    ctx.arc(8.5, -6, 4.5, -Math.PI * 0.45, Math.PI * 0.45);
    strokeInk(ctx, inkHex, sw);
    // Steel frothing pitcher
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(8, -14);
    ctx.lineTo(9.5, 2);
    ctx.lineTo(-9, 2);
    ctx.closePath();
    ctx.fillStyle = '#C9D2D6';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#9BA8AE';
    ctx.fillRect(2, -16, 10, 22);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
  } else if (style === 'paper_pastry_bag') {
    ctx.beginPath();
    ctx.moveTo(-8.5, -19);
    ctx.lineTo(-5.5, -23);
    ctx.lineTo(-2, -19);
    ctx.lineTo(2, -23);
    ctx.lineTo(6, -19);
    ctx.lineTo(8.5, -23);
    ctx.lineTo(10, 2.5);
    ctx.lineTo(-10, 2.5);
    ctx.closePath();
    ctx.fillStyle = '#E0B98C';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#C6996A';
    ctx.fillRect(3, -24, 10, 30);
    ctx.restore();
    strokeInk(ctx, inkHex, sw);
    // Bakery emblem mark
    ctx.beginPath();
    ctx.ellipse(0, -8, 4.2, 2.8, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#C85A3A';
    ctx.fill();
  } else if (style === 'order_notepad') {
    ctx.beginPath();
    ctx.roundRect(-8.5, -18, 17, 21, 2.5);
    ctx.fillStyle = '#F2E6D5';
    ctx.fill();
    strokeInk(ctx, inkHex, sw);
    // Spiral rings + 3 note lines (Rule 4)
    ctx.beginPath();
    for (const rx of [-5, 0, 5]) {
      ctx.moveTo(rx, -19.5);
      ctx.lineTo(rx, -16.5);
    }
    ctx.moveTo(-5, -10.5);
    ctx.lineTo(5, -10.5);
    ctx.moveTo(-5, -6.5);
    ctx.lineTo(4, -6.5);
    ctx.moveTo(-5, -2.5);
    ctx.lineTo(2, -2.5);
    strokeDetailMark(ctx, inkHex, sw);
  }
  ctx.restore();
}
