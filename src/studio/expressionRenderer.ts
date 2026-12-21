import { clamp, type CapsuleGeometryMetrics } from './capsuleEngine';
import type { EvaluatedExpressionFrame, MannequinFinishId } from './types';

function isGrey(finish: MannequinFinishId): boolean {
  return finish === 'GREYSCALE_STUDY';
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Renders the bespoke parametric Hearth & Roast expressive face onto the L08 face coordinate frame.
 * Supports independent left/right eyelids, gaze tracking, cheek-push squint, tapered expressive brows,
 * dynamic blush + shy hash marks, and 6 distinct parametric mouth topologies.
 */
export function drawExpressiveFace(
  ctx: CanvasRenderingContext2D,
  expr: EvaluatedExpressionFrame,
  leftEyeX: number,
  rightEyeX: number,
  inkHex: string,
  finish: MannequinFinishId
): void {
  const grey = isGrey(finish);

  const cheekPuff = clamp(expr.cheekPuff ?? 0, -0.3, 1.0);
  const eyeMoisture = clamp(expr.eyeMoisture ?? 0, 0, 1.0);
  const browFurrow = clamp(expr.browFurrow ?? 0, 0, 1.0);
  const mouthPucker = clamp(expr.mouthPucker ?? 0, 0, 1.0);

  // 1. Dynamic felted-wool cheek blush + plush Duchenne cheek-puff cushions
  const blushAmt = clamp(expr.blushIntensity, 0, 1.6);
  if (blushAmt > 0.04 || cheekPuff > 0.2) {
    const blushY = 6.4 - expr.eyeSquint * 1.15 - Math.max(0, cheekPuff) * 1.1;
    const blushRx = 6.2 + blushAmt * 1.55 + Math.max(0, cheekPuff) * 1.5;
    const blushRy = 3.8 + blushAmt * 0.88 + Math.max(0, cheekPuff) * 0.95;
    const baseAlpha = Math.min(0.84, 0.42 * blushAmt);

    for (const bx of [leftEyeX - 4.7, rightEyeX + 4.3]) {
      if (blushAmt > 0.04) {
        const grad = ctx.createRadialGradient(bx, blushY, 0.4, bx, blushY, blushRx);
        if (grey) {
          grad.addColorStop(0, `rgba(116, 126, 134, ${(baseAlpha * 0.72).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(116, 126, 134, 0)');
        } else {
          grad.addColorStop(0, `rgba(234, 124, 112, ${baseAlpha.toFixed(3)})`);
          grad.addColorStop(0.65, `rgba(232, 132, 118, ${(baseAlpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(232, 132, 118, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(bx, blushY, blushRx, blushRy, 0, 0, Math.PI * 2);
        ctx.fill();

        if (blushAmt > 0.35) {
          ctx.fillStyle = `rgba(255, 248, 244, ${Math.min(0.55, blushAmt * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx - 1.2, blushY - 0.9, 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft plush cheek-puff volume highlight & pout curve when cheekPuff is active
      if (cheekPuff > 0.32) {
        ctx.save();
        ctx.strokeStyle = grey
          ? `rgba(104, 112, 118, ${((cheekPuff - 0.25) * 0.42).toFixed(3)})`
          : `rgba(178, 106, 90, ${((cheekPuff - 0.25) * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        const sideSign = bx < 0 ? -1 : 1;
        ctx.beginPath();
        ctx.arc(
          bx + sideSign * 0.8,
          blushY + 0.5,
          3.4 + cheekPuff * 1.4,
          sideSign < 0 ? Math.PI * 0.65 : -Math.PI * 0.12,
          sideSign < 0 ? Math.PI * 1.12 : Math.PI * 0.35
        );
        ctx.stroke();
        ctx.restore();
      }

      // Shy / flustered storybook blush hash ticks when blush is intense
      if (blushAmt > 1.02) {
        ctx.save();
        ctx.strokeStyle = grey
          ? 'rgba(92, 100, 108, 0.45)'
          : `rgba(206, 86, 78, ${Math.min(0.62, (blushAmt - 0.9) * 0.9).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        for (const ox of [-2.4, 0, 2.4]) {
          ctx.beginPath();
          ctx.moveTo(bx + ox - 0.9, blushY + 1.3);
          ctx.lineTo(bx + ox + 0.9, blushY - 1.5);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  ctx.fillStyle = inkHex;
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 2. Independent Left & Right Eyes
  const eyeSpecs = [
    {
      ex: leftEyeX,
      open: expr.eyeOpenLeft,
      sideSign: -1 as const,
      browH: expr.browLeftHeight,
      browTilt: expr.browLeftTilt,
    },
    {
      ex: rightEyeX,
      open: expr.eyeOpenRight,
      sideSign: 1 as const,
      browH: expr.browRightHeight,
      browTilt: expr.browRightTilt,
    },
  ];

  const gazeShiftX = expr.gazeX * 2.15;
  const gazeShiftY = expr.gazeY * 1.55;
  const squint = clamp(expr.eyeSquint, 0, 1);

  for (const spec of eyeSpecs) {
    const { ex, open, sideSign } = spec;
    const eyeCenterY = -0.3;

    // Closed eye / blink / wink state
    if (open <= 0.14) {
      ctx.save();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.35;
      if (expr.eyeShape === 'happy_arc' || expr.mouthCurve > 0.35) {
        // Joyful upward curved shut eye (e.g. wink or beaming laugh)
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY + 1.8, 4.1, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (expr.eyeShape === 'soft_droop') {
        // Calm resting downward U-lid
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY - 1.0, 3.8, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
      } else {
        // Clean organic blink line with subtle outer lash flick
        ctx.beginPath();
        ctx.moveTo(ex - 4.1, eyeCenterY + 0.4);
        ctx.quadraticCurveTo(ex, eyeCenterY + 2.0, ex + 4.1, eyeCenterY + 0.4);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ex + sideSign * 3.8, eyeCenterY + 0.5);
        ctx.lineTo(ex + sideSign * 5.2, eyeCenterY - 0.5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (expr.eyeShape === 'happy_arc') {
      // Smiling crescent arcs scaled smoothly by openness
      ctx.save();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.45;
      const arcR = 3.9 + clamp(open - 0.8, -0.25, 0.35) * 1.4;
      ctx.beginPath();
      ctx.arc(ex, eyeCenterY + 1.4, arcR, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      // Subtle cheek crease accent under smiling eye
      if (squint > 0.35) {
        ctx.strokeStyle = grey ? 'rgba(92,98,104,0.35)' : 'rgba(182, 108, 92, 0.35)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY + 4.2, 3.1, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      }
      ctx.restore();
    } else if (expr.eyeShape === 'dizzy') {
      // Comic concentric spiral eye
      ctx.save();
      ctx.translate(ex + gazeShiftX * 0.45, eyeCenterY + gazeShiftY * 0.45);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      const turns = 2.15;
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * turns * Math.PI * 2 * sideSign;
        const r = 0.5 + t * 3.8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      // Glossy bead / sclera / sparkle / soft-droop parametric eye
      const isWide = expr.eyeShape === 'wide';
      const isSparkle = expr.eyeShape === 'sparkle';
      const isDroop = expr.eyeShape === 'soft_droop';

      const baseRx = isWide ? 4.35 : isSparkle ? 3.85 : 3.35;
      const baseRy = isWide ? 4.85 : isSparkle ? 4.25 : 3.75;
      const openRy = Math.max(1.25, baseRy * clamp(open, 0.22, 1.38));
      const squintLift = squint * 1.55;
      const clippedRy = Math.max(1.1, openRy - squintLift * 0.45);

      ctx.save();

      // Wide startled sclera white ring behind contracted pupil
      if (isWide) {
        ctx.fillStyle = grey ? '#F4F6F8' : '#FFFBF5';
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.ellipse(ex, eyeCenterY, baseRx, clippedRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Contracted startled iris + crisp catchlight
        const pupilR = clamp(1.95 * expr.pupilScale, 1.15, 2.95);
        ctx.fillStyle = inkHex;
        ctx.beginPath();
        ctx.arc(ex + gazeShiftX * 0.85, eyeCenterY + gazeShiftY * 0.85, pupilR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(
          ex + gazeShiftX * 0.85 - pupilR * 0.38,
          eyeCenterY + gazeShiftY * 0.85 - pupilR * 0.38,
          0.72,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        // Clip to the organic eye aperture (allows crisp upper-lid half-close & lower-lid cheek squint!)
        ctx.save();
        ctx.beginPath();
        const topLidY = eyeCenterY - openRy;
        const botLidY = eyeCenterY + openRy - squintLift * 1.15;
        const halfH = Math.max(0.8, (botLidY - topLidY) * 0.5);
        const midY = (topLidY + botLidY) * 0.5;
        ctx.ellipse(ex, midY, baseRx + 0.3, halfH + 0.25, 0, 0, Math.PI * 2);
        ctx.clip();

        // Dark espresso iris body shifted by gaze
        const irisRx = baseRx * clamp(expr.pupilScale, 0.72, 1.18);
        const irisRy = baseRy * clamp(expr.pupilScale, 0.72, 1.18);
        const ix = ex + gazeShiftX;
        const iy = eyeCenterY + gazeShiftY;

        ctx.fillStyle = inkHex;
        ctx.beginPath();
        ctx.ellipse(ix, iy, irisRx, irisRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm roast lower iris reflection crescent (adds jewel-like life to eyes)
        if (!grey && open > 0.45) {
          ctx.fillStyle = isSparkle ? 'rgba(244, 198, 114, 0.52)' : 'rgba(138, 88, 62, 0.45)';
          ctx.beginPath();
          ctx.ellipse(ix, iy + irisRy * 0.42, irisRx * 0.62, irisRy * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Catchlights / Sparkle star highlight
        if (isSparkle) {
          ctx.fillStyle = grey ? '#FFFFFF' : '#FFF7D6';
          drawFourPointStar(ctx, ix - 0.6, iy - 0.8, 2.35, 0.72);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ix + 1.35, iy + 1.25, 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ix - irisRx * 0.34, iy - irisRy * 0.36, Math.min(1.3, irisRx * 0.37), 0, Math.PI * 2);
          ctx.fill();
          if (open > 0.55) {
            ctx.beginPath();
            ctx.arc(ix + irisRx * 0.32, iy + irisRy * 0.28, 0.52, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Emotional eye-moisture tear meniscus & crystalline lower rim shimmer
        if (eyeMoisture > 0.16 && open > 0.35) {
          const moistAlpha = Math.min(0.82, eyeMoisture * 0.85);
          ctx.strokeStyle = grey
            ? `rgba(240, 245, 250, ${moistAlpha.toFixed(3)})`
            : `rgba(232, 247, 255, ${moistAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.15 + eyeMoisture * 0.65;
          ctx.beginPath();
          ctx.arc(ix, iy + irisRy * 0.12, irisRx * 0.72, Math.PI * 0.16, Math.PI * 0.84);
          ctx.stroke();

          if (eyeMoisture > 0.42) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(moistAlpha * 0.92).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(ix + sideSign * irisRx * 0.44, iy + irisRy * 0.36, 0.72 + eyeMoisture * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        // Crisp upper eyelid arc (bold & expressive on half-lids & soft_droop, snug & delicate when wide open)
        const lidSlant = isDroop ? sideSign * 0.95 : 0;
        const lidTopY = eyeCenterY - openRy;
        if (open < 0.82 || isDroop) {
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = open < 0.72 || isDroop ? 2.15 : 1.55;
          ctx.beginPath();
          ctx.moveTo(ex - baseRx - 0.6, lidTopY + 1.5 - lidSlant);
          ctx.quadraticCurveTo(ex, lidTopY - 0.35, ex + baseRx + 0.6, lidTopY + 1.5 + lidSlant);
          ctx.stroke();
        } else {
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ex, eyeCenterY, baseRx + 0.35, Math.PI * 1.18, Math.PI * 1.82);
          ctx.stroke();
        }

        // Lower lid squint cheek-push arc when squinting / smirking / skeptical
        if (squint > 0.22) {
          const lowerY = eyeCenterY + openRy - squintLift * 1.1;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(ex - baseRx + 0.2, lowerY + 0.7);
          ctx.quadraticCurveTo(ex, lowerY - 0.8 * squint, ex + baseRx - 0.2, lowerY + 0.7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Independent Tapered Expressive Eyebrow
    const browBaseY = -6.7 - spec.browH * 3.7;
    const browHalfW = 3.6;
    // +1 tilts INNER corner down (determined/furrowed V); -1 tilts OUTER corner down (worried/soft)
    const innerDrop = spec.browTilt * 2.25;
    const outerDrop = -spec.browTilt * 1.15;
    const innerX = ex - sideSign * browHalfW;
    const outerX = ex + sideSign * browHalfW;
    const archLift = -0.85 - Math.max(0, spec.browH) * 0.85 - Math.max(0, spec.browTilt) * 0.45;

    ctx.save();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.95;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(innerX, browBaseY + innerDrop);
    ctx.quadraticCurveTo(ex, browBaseY + archLift, outerX, browBaseY + outerDrop);
    ctx.stroke();
    ctx.restore();
  }

  // 3b. Subtle Inner Glabella Brow-Furrow Crease (concentration / empathy / pout)
  if (browFurrow > 0.18) {
    const midBrowX = (leftEyeX + rightEyeX) * 0.5 + 0.4;
    const avgBrowH = (expr.browLeftHeight + expr.browRightHeight) * 0.5;
    const furrowY = -5.6 - avgBrowH * 3.0;
    const furrowAlpha = Math.min(0.68, (browFurrow - 0.12) * 0.78);
    ctx.save();
    ctx.strokeStyle = grey
      ? `rgba(68, 74, 80, ${furrowAlpha.toFixed(3)})`
      : `rgba(98, 62, 46, ${furrowAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    const spread = 1.65 - browFurrow * 0.35;
    ctx.beginPath();
    ctx.moveTo(midBrowX - spread, furrowY - 1.4);
    ctx.quadraticCurveTo(midBrowX - spread * 0.6, furrowY + 0.2, midBrowX - spread * 0.9, furrowY + 1.8);
    ctx.moveTo(midBrowX + spread, furrowY - 1.4);
    ctx.quadraticCurveTo(midBrowX + spread * 0.6, furrowY + 0.2, midBrowX + spread * 0.9, furrowY + 1.8);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Parametric Mouth (6 topologies + asymmetry skew + lip pucker + interior/tongue/teeth)
  const cx = 0.85 + expr.mouthSkew * 1.85;
  const cy = 6.15 + expr.mouthOpen * 0.65 - mouthPucker * 0.45;
  const puckerWidthScale = 1 - mouthPucker * 0.34;
  const hw = 4.65 * clamp(expr.mouthWidth, 0.5, 1.5) * puckerWidthScale;
  const curve = clamp(expr.mouthCurve, -1, 1);
  const mOpen = clamp(expr.mouthOpen, 0, 1);
  const skewY = expr.mouthSkew * 1.9;
  const mouthInterior = grey ? '#636B73' : '#7E3530';
  const tongueFill = grey ? '#9EA6AE' : '#DE7B74';

  ctx.save();
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr.mouthShape === 'o_sip') {
    const rx = Math.max(1.8, (2.1 + mOpen * 2.2) * clamp(expr.mouthWidth, 0.7, 1.35));
    const ry = Math.max(2.0, 2.3 + mOpen * 3.5);
    ctx.fillStyle = mouthInterior;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.5, rx, ry, expr.mouthSkew * 0.18, 0, Math.PI * 2);
    ctx.fill();
    if (mOpen > 0.35) {
      ctx.fillStyle = tongueFill;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.5 + ry * 0.45, rx * 0.65, ry * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1.95;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.5, rx, ry, expr.mouthSkew * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expr.mouthShape === 'cat') {
    // Cozy `:3` double-scallop cat smile (+ optional playful open triangle)
    const dip = 2.6 + Math.max(0, curve) * 1.5;
    if (mOpen > 0.22) {
      ctx.fillStyle = tongueFill;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.38, cy + 0.5);
      ctx.quadraticCurveTo(cx, cy + 1.5 + mOpen * 4.8, cx + hw * 0.38, cy + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }
    ctx.lineWidth = 2.05;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - 0.5 - skewY * 0.4);
    ctx.quadraticCurveTo(cx - hw * 0.48, cy + dip, cx, cy - 0.2);
    ctx.quadraticCurveTo(cx + hw * 0.48, cy + dip, cx + hw, cy - 0.5 + skewY * 0.4);
    ctx.stroke();
  } else if (expr.mouthShape === 'wavy') {
    const amp = 1.45 + mOpen * 1.65;
    ctx.lineWidth = 2.05;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + skewY * 0.3);
    ctx.bezierCurveTo(
      cx - hw * 0.55,
      cy - amp,
      cx - hw * 0.15,
      cy + amp,
      cx,
      cy
    );
    ctx.bezierCurveTo(
      cx + hw * 0.15,
      cy - amp,
      cx + hw * 0.55,
      cy + amp,
      cx + hw,
      cy - skewY * 0.3
    );
    ctx.stroke();
  } else if (expr.mouthShape === 'tongue') {
    // Cheeky smile + peeking rosy tongue
    const leftY = cy - curve * 1.3 - skewY * 0.45;
    const rightY = cy - curve * 1.3 + skewY * 0.45;
    const midY = cy + curve * 2.8;
    const tongueX = cx + (expr.mouthSkew >= -0.1 ? hw * 0.28 : -hw * 0.28);
    const tongueH = 3.2 + mOpen * 2.6;

    ctx.fillStyle = tongueFill;
    ctx.beginPath();
    ctx.moveTo(tongueX - 2.4, midY - 0.6);
    ctx.quadraticCurveTo(tongueX - 2.6, midY + tongueH, tongueX, midY + tongueH);
    ctx.quadraticCurveTo(tongueX + 2.6, midY + tongueH, tongueX + 2.4, midY - 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // Subtle center crease on tongue
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(tongueX, midY + 0.4);
    ctx.lineTo(tongueX, midY + tongueH * 0.62);
    ctx.stroke();

    // Upper smile curve overlapping tongue root
    ctx.lineWidth = 2.15;
    ctx.beginPath();
    ctx.moveTo(cx - hw, leftY);
    ctx.quadraticCurveTo(cx, midY, cx + hw, rightY);
    ctx.stroke();
  } else if (expr.mouthShape === 'flat') {
    const leftY = cy - skewY * 0.6;
    const rightY = cy + skewY * 0.6;
    if (mOpen > 0.2) {
      const boxH = 1.4 + mOpen * 2.8;
      ctx.fillStyle = grey ? '#F0F2F4' : '#FFF9F2';
      ctx.beginPath();
      ctx.roundRect(cx - hw * 0.85, cy - boxH * 0.5, hw * 1.7, boxH, 1.8);
      ctx.fill();
      ctx.lineWidth = 1.75;
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.05;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.88, leftY);
      ctx.quadraticCurveTo(cx, cy + curve * 1.2, cx + hw * 0.88, rightY);
      ctx.stroke();
    }
  } else {
    // 'curve' — flagship expressive smile / frown / open laugh / shocked gasp
    const leftY = cy - curve * 1.55 - skewY * 0.65;
    const rightY = cy - curve * 1.55 + skewY * 0.65;
    const midY = cy + curve * 3.85;

    if (mOpen > 0.14) {
      const openDepth = 2.2 + mOpen * 5.6;
      const upperCtrlY = curve >= 0 ? cy - curve * 0.9 : cy - openDepth * 0.45;
      const lowerCtrlY = curve >= 0 ? cy + openDepth + curve * 1.5 : cy + openDepth * 0.72;

      const traceOpenMouth = () => {
        ctx.beginPath();
        ctx.moveTo(cx - hw, leftY);
        ctx.quadraticCurveTo(cx, upperCtrlY, cx + hw, rightY);
        ctx.quadraticCurveTo(cx, lowerCtrlY, cx - hw, leftY);
        ctx.closePath();
      };

      ctx.save();
      traceOpenMouth();
      ctx.fillStyle = mouthInterior;
      ctx.fill();

      ctx.save();
      ctx.clip();
      // Warm rosy tongue tucked along bottom of open mouth
      ctx.fillStyle = tongueFill;
      ctx.beginPath();
      ctx.ellipse(cx, lowerCtrlY - 0.6, hw * 0.64, openDepth * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny cream upper tooth bar on big joyful open laughs
      if (curve > 0.25 && mOpen > 0.34) {
        ctx.fillStyle = grey ? '#F4F6F8' : '#FFFBF5';
        ctx.fillRect(cx - hw * 0.72, Math.min(leftY, rightY) - 1.2, hw * 1.44, 2.35);
      }
      ctx.restore();

      // Re-trace mouth contour because Canvas2D save/restore does not preserve the current path
      traceOpenMouth();
      ctx.lineWidth = 1.95;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.lineWidth = 2.15;
      ctx.beginPath();
      ctx.moveTo(cx - hw, leftY);
      ctx.quadraticCurveTo(cx, midY, cx + hw, rightY);
      ctx.stroke();

      // Cozy corner dimple tick on warm smiles
      if (curve > 0.45) {
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx + hw + 1.1, rightY - 0.6, 1.1, Math.PI * 0.85, Math.PI * 1.45);
        ctx.stroke();
      }
    }
  }

  // Subtle plush lower-lip shadow crescent when mouthPucker is elevated (pout / thoughtful lip purse)
  if (mouthPucker > 0.24) {
    ctx.strokeStyle = grey
      ? `rgba(88, 96, 102, ${(mouthPucker * 0.42).toFixed(3)})`
      : `rgba(148, 86, 72, ${(mouthPucker * 0.45).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy + 3.4 + mOpen * 1.8, 1.8 + mouthPucker * 0.9, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders animated diegetic micro-tells (sweat drop, sparkle, sigh cloud, question mark,
 * heart pop, steam puff, anger vein, sleep zzz, music note) anchored in puppet space.
 */
export function drawExpressionTell(
  ctx: CanvasRenderingContext2D,
  expr: EvaluatedExpressionFrame,
  m: CapsuleGeometryMetrics,
  isFront: boolean,
  finish: MannequinFinishId,
  headFace: { x: number; y: number },
  crownAnchor: { x: number; y: number },
  inkHex: string
): void {
  if (expr.tellId === 'none') return;
  const grey = isGrey(finish);
  const p = expr.tellPhase; // continuous radians
  const side = isFront ? 1 : -1;

  // Base anchor hovering cleanly beside upper-right temple/crown (unclipped by hats)
  const anchorX = crownAnchor.x + side * (m.cheekHalfW * 0.88 + 6);
  const anchorY = crownAnchor.y + 10;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (expr.tellId) {
    case 'sweat_drop': {
      const cycle = ((p / (Math.PI * 2)) % 1 + 1) % 1;
      const slide = cycle * 7.5;
      const alpha = cycle < 0.8 ? 1 : (1 - cycle) / 0.2;
      const tx = headFace.x + side * (m.cheekHalfW * 0.78 + 3);
      const ty = crownAnchor.y + 16 + slide;

      ctx.globalAlpha *= clamp(alpha, 0.2, 1);
      ctx.translate(tx, ty);
      ctx.fillStyle = grey ? '#CFD8DE' : '#96D5F4';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.bezierCurveTo(4.2, -1.0, 4.6, 4.8, 0, 5.4);
      ctx.bezierCurveTo(-4.6, 4.8, -4.2, -1.0, 0, -6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.ellipse(-1.2, 0.6, 1.0, 2.0, -0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sparkle': {
      const pulse1 = 0.82 + Math.sin(p * 1.4) * 0.24;
      const pulse2 = 0.78 + Math.cos(p * 1.4 + 0.8) * 0.26;
      const fill = grey ? '#ECEFF1' : '#FBE07E';

      ctx.save();
      ctx.translate(anchorX, anchorY - 4 + Math.sin(p) * 2.2);
      ctx.scale(pulse1, pulse1);
      ctx.fillStyle = fill;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.4;
      drawFourPointStar(ctx, 0, 0, 7.6, 2.3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(anchorX + side * 8.5, anchorY - 13 + Math.cos(p) * 1.8);
      ctx.scale(pulse2, pulse2);
      ctx.fillStyle = grey ? '#DCE2E6' : '#FFF4C2';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.15;
      drawFourPointStar(ctx, 0, 0, 4.6, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'steam_puff': {
      const strokeCol = grey ? 'rgba(220, 226, 232, 0.86)' : 'rgba(255, 244, 230, 0.9)';
      for (let i = 0; i < 2; i++) {
        const c = (((p * 0.35 + i * 0.5) % 1) + 1) % 1;
        const sx = crownAnchor.x + (i === 0 ? -9 : 9) + Math.sin(c * Math.PI * 2) * 2.2;
        const sy = crownAnchor.y - 4 - c * 15;
        ctx.save();
        ctx.globalAlpha *= Math.sin(c * Math.PI);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 6);
        ctx.bezierCurveTo(sx - 3.5, sy + 2, sx + 3.5, sy - 2, sx, sy - 6);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'sigh_cloud': {
      const c = (((p * 0.38) % 1) + 1) % 1;
      const sx = headFace.x + side * (m.cheekHalfW * 0.72 + 8 + c * 9);
      const sy = headFace.y + 4 - c * 4.5;
      const scale = 0.72 + c * 0.42;
      ctx.globalAlpha *= Math.sin(c * Math.PI);
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      ctx.fillStyle = grey ? '#E2E7EB' : '#F7F1E7';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(-3.5, 0.5, 3.6, 0, Math.PI * 2);
      ctx.arc(1.2, -1.6, 4.4, 0, Math.PI * 2);
      ctx.arc(5.2, 0.8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'question_mark': {
      const bob = Math.sin(p * 1.15) * 2.6;
      ctx.translate(anchorX + side * 2, anchorY - 12 + bob);
      ctx.rotate(Math.sin(p * 0.7) * 0.08);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, -4.2, 4.1, Math.PI * 1.05, Math.PI * 0.25);
      ctx.quadraticCurveTo(2.4, -0.5, 0, 1.4);
      ctx.lineTo(0, 3.1);
      ctx.stroke();

      ctx.strokeStyle = grey ? '#F0F3F5' : '#FBE08C';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.fillStyle = grey ? '#F0F3F5' : '#FBE08C';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 6.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'heart_pop': {
      const c = (((p * 0.42) % 1) + 1) % 1;
      const hx = anchorX + Math.sin(p * 1.2) * 2.5;
      const hy = anchorY - 4 - c * 11;
      const scale = 0.82 + Math.sin(c * Math.PI) * 0.28;
      ctx.globalAlpha *= Math.min(1, Math.sin(c * Math.PI) * 1.45);
      ctx.translate(hx, hy);
      ctx.scale(scale, scale);
      ctx.fillStyle = grey ? '#C6CED4' : '#EB7478';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(0, 5.2);
      ctx.bezierCurveTo(-7.2, 0.6, -7.2, -5.6, -3.2, -5.6);
      ctx.bezierCurveTo(-1.0, -5.6, 0, -3.4, 0, -2.5);
      ctx.bezierCurveTo(0, -3.4, 1.0, -5.6, 3.2, -5.6);
      ctx.bezierCurveTo(7.2, -5.6, 7.2, 0.6, 0, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(-2.6, -2.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'anger_vein': {
      const pulse = 0.9 + Math.abs(Math.sin(p * 2.2)) * 0.22;
      ctx.translate(headFace.x + side * (m.cheekHalfW * 0.68), crownAnchor.y + 15);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = grey ? '#5B646B' : '#D94D46';
      ctx.lineWidth = 2.0;
      const d = 2.1;
      const r = 4.6;
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(sx * r, sy * d);
        ctx.quadraticCurveTo(sx * d, sy * d, sx * d, sy * r);
        ctx.stroke();
      }
      break;
    }

    case 'sleep_zzz': {
      for (let i = 0; i < 3; i++) {
        const c = (((p * 0.28 + i * 0.33) % 1) + 1) % 1;
        const zx = anchorX + side * (c * 9) + Math.sin(c * Math.PI * 2) * 1.8;
        const zy = anchorY + 2 - c * 22;
        const s = 0.65 + c * 0.45;
        ctx.save();
        ctx.globalAlpha *= Math.sin(c * Math.PI);
        ctx.translate(zx, zy);
        ctx.scale(s, s);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-3.4, -3.5);
        ctx.lineTo(3.4, -3.5);
        ctx.lineTo(-3.4, 3.5);
        ctx.lineTo(3.4, 3.5);
        ctx.stroke();
        ctx.strokeStyle = grey ? '#E4E9ED' : '#C9DDF4';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'music_note': {
      const bob = Math.sin(p * 1.45) * 3.0;
      const sway = Math.cos(p * 1.1) * 0.14;
      ctx.translate(anchorX + side * 2, anchorY - 8 + bob);
      ctx.rotate(sway);
      ctx.fillStyle = grey ? '#CFD6DC' : '#F4C46A';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.65;
      // Note head
      ctx.beginPath();
      ctx.ellipse(-1.8, 3.8, 3.4, 2.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Stem & flag
      ctx.beginPath();
      ctx.moveTo(1.2, 3.2);
      ctx.lineTo(1.2, -6.5);
      ctx.quadraticCurveTo(6.2, -5.2, 5.4, -0.6);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
