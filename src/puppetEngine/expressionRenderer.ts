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

function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.82);
  ctx.bezierCurveTo(
    cx - size * 1.18,
    cy + size * 0.14,
    cx - size * 1.16,
    cy - size * 0.88,
    cx - size * 0.52,
    cy - size * 0.88
  );
  ctx.bezierCurveTo(
    cx - size * 0.14,
    cy - size * 0.88,
    cx,
    cy - size * 0.5,
    cx,
    cy - size * 0.36
  );
  ctx.bezierCurveTo(
    cx,
    cy - size * 0.5,
    cx + size * 0.14,
    cy - size * 0.88,
    cx + size * 0.52,
    cy - size * 0.88
  );
  ctx.bezierCurveTo(
    cx + size * 1.16,
    cy - size * 0.88,
    cx + size * 1.18,
    cy + size * 0.14,
    cx,
    cy + size * 0.82
  );
  ctx.closePath();
}

export interface ExpressiveFaceRenderOptions {
  /** Minimum safe Y coordinate in face-local space so raised brows never collide with front bangs */
  browSafeMinY?: number;
  /** Subtle outline thickness multiplier adapted to body scale */
  outlineScale?: number;
}

/**
 * Renders the bespoke parametric Hearth & Roast expressive face onto the L08 face coordinate frame.
 * Supports independent left/right eyelids, gaze tracking, cheek-push squint, tapered expressive brows,
 * dynamic blush + shy hash marks, 10 eye topologies, and 10 parametric mouth topologies.
 */
export function drawExpressiveFace(
  ctx: CanvasRenderingContext2D,
  expr: EvaluatedExpressionFrame,
  leftEyeX: number,
  rightEyeX: number,
  inkHex: string,
  finish: MannequinFinishId,
  options?: ExpressiveFaceRenderOptions
): void {
  const grey = isGrey(finish);
  const browSafeMinY = options?.browSafeMinY ?? -9.6;
  const inkScale = clamp(options?.outlineScale ?? 1.0, 0.85, 1.2);

  const cheekPuff = clamp(expr.cheekPuff ?? 0, -0.3, 1.0);
  const eyeMoisture = clamp(expr.eyeMoisture ?? 0, 0, 1.0);
  const browFurrow = clamp(expr.browFurrow ?? 0, 0, 1.0);
  const mouthPucker = clamp(expr.mouthPucker ?? 0, 0, 1.0);

  // 1. Soft airbrushed rosy-peach cheek blush + plush Duchenne cheek-puff cushions
  const blushAmt = clamp(expr.blushIntensity, 0, 1.6);
  if (blushAmt > 0.04 || cheekPuff > 0.2) {
    const blushY = 5.4 - expr.eyeSquint * 0.95 - Math.max(0, cheekPuff) * 0.95;
    const blushRx = 6.8 + blushAmt * 1.45 + Math.max(0, cheekPuff) * 1.35;
    const blushRy = 4.2 + blushAmt * 0.85 + Math.max(0, cheekPuff) * 0.85;
    const baseAlpha = Math.min(0.82, 0.46 * blushAmt);

    for (const bx of [leftEyeX - 3.6, rightEyeX + 3.4]) {
      if (blushAmt > 0.04) {
        const grad = ctx.createRadialGradient(bx, blushY, 0.5, bx, blushY, blushRx);
        if (grey) {
          grad.addColorStop(0, `rgba(116, 126, 134, ${(baseAlpha * 0.68).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(116, 126, 134, 0)');
        } else {
          grad.addColorStop(0, `rgba(238, 138, 126, ${baseAlpha.toFixed(3)})`);
          grad.addColorStop(0.58, `rgba(238, 148, 136, ${(baseAlpha * 0.46).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(238, 148, 136, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(bx, blushY, blushRx, blushRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft plush cheek-puff volume highlight & pout curve when cheekPuff is active
      if (cheekPuff > 0.34) {
        ctx.save();
        ctx.strokeStyle = grey
          ? `rgba(104, 112, 118, ${((cheekPuff - 0.25) * 0.42).toFixed(3)})`
          : `rgba(178, 106, 90, ${((cheekPuff - 0.25) * 0.44).toFixed(3)})`;
        ctx.lineWidth = 1.2 * inkScale;
        ctx.lineCap = 'round';
        const sideSign = bx < 0 ? -1 : 1;
        ctx.beginPath();
        ctx.arc(
          bx + sideSign * 0.8,
          blushY + 0.5,
          3.4 + cheekPuff * 1.35,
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
        ctx.lineWidth = 1.05 * inkScale;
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

  const gazeShiftX = expr.gazeX * 2.1;
  const gazeShiftY = expr.gazeY * 1.5;
  const squint = clamp(expr.eyeSquint, 0, 1);

  for (const spec of eyeSpecs) {
    const { ex, open, sideSign } = spec;
    const eyeCenterY = -0.3;

    // Closed eye / blink / wink state
    if (open <= 0.14) {
      ctx.save();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.35 * inkScale;
      if (expr.eyeShape === 'happy_arc' || expr.mouthCurve > 0.35) {
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY + 1.8, 4.1, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (expr.eyeShape === 'soft_droop') {
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY - 1.0, 3.8, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(ex - 4.1, eyeCenterY + 0.4);
        ctx.quadraticCurveTo(ex, eyeCenterY + 2.0, ex + 4.1, eyeCenterY + 0.4);
        ctx.stroke();
        ctx.lineWidth = 1.4 * inkScale;
        ctx.beginPath();
        ctx.moveTo(ex + sideSign * 3.8, eyeCenterY + 0.5);
        ctx.lineTo(ex + sideSign * 5.2, eyeCenterY - 0.5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (expr.eyeShape === 'happy_arc') {
      ctx.save();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.45 * inkScale;
      const arcR = 3.9 + clamp(open - 0.8, -0.25, 0.35) * 1.4;
      ctx.beginPath();
      ctx.arc(ex, eyeCenterY + 1.4, arcR, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      if (squint > 0.35) {
        ctx.strokeStyle = grey ? 'rgba(92,98,104,0.35)' : 'rgba(182, 108, 92, 0.35)';
        ctx.lineWidth = 1.1 * inkScale;
        ctx.beginPath();
        ctx.arc(ex, eyeCenterY + 4.2, 3.1, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      }
      ctx.restore();
    } else if (expr.eyeShape === 'tight_squeeze') {
      // Joyful / cheeky `> <` squeeze chevrons with crisp curved arms
      ctx.save();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.4 * inkScale;
      const dir = -sideSign; // left eye points right (>), right eye points left (<)
      const tipX = ex + dir * 2.8;
      const outerX = ex - dir * 3.2;
      ctx.beginPath();
      ctx.moveTo(outerX, eyeCenterY - 2.9);
      ctx.quadraticCurveTo(ex + dir * 0.4, eyeCenterY - 1.2, tipX, eyeCenterY + 0.1);
      ctx.quadraticCurveTo(ex + dir * 0.4, eyeCenterY + 1.4, outerX, eyeCenterY + 3.1);
      ctx.stroke();
      // Subtle cheek crinkle under outer corner
      ctx.strokeStyle = grey ? 'rgba(92,98,104,0.32)' : 'rgba(182, 108, 92, 0.34)';
      ctx.lineWidth = 1.05 * inkScale;
      ctx.beginPath();
      ctx.moveTo(outerX - dir * 0.4, eyeCenterY + 4.2);
      ctx.quadraticCurveTo(ex, eyeCenterY + 3.6, tipX - dir * 0.4, eyeCenterY + 4.0);
      ctx.stroke();
      ctx.restore();
    } else if (expr.eyeShape === 'heart') {
      // Velvety heart-shaped starry eyes with warm specular glint
      ctx.save();
      const ix = ex + gazeShiftX * 0.55;
      const iy = eyeCenterY + gazeShiftY * 0.55;
      const sz = 4.5 * clamp(expr.pupilScale, 0.82, 1.22);
      const heartGrad = ctx.createRadialGradient(ix - 1.2, iy - 1.5, 0.4, ix, iy, sz * 1.2);
      if (grey) {
        heartGrad.addColorStop(0, '#969FA6');
        heartGrad.addColorStop(1, '#4C535A');
      } else {
        heartGrad.addColorStop(0, '#F5858D');
        heartGrad.addColorStop(0.55, '#DF5665');
        heartGrad.addColorStop(1, '#9E2F3E');
      }
      ctx.fillStyle = heartGrad;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.45 * inkScale;
      drawHeartPath(ctx, ix, iy, sz);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.arc(ix - sz * 0.36, iy - sz * 0.28, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(ix + sz * 0.28, iy + sz * 0.16, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (expr.eyeShape === 'dizzy') {
      ctx.save();
      ctx.translate(ex + gazeShiftX * 0.45, eyeCenterY + gazeShiftY * 0.45);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.75 * inkScale;
      ctx.beginPath();
      const turns = 2.15;
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * turns * Math.PI * 2 * sideSign;
        const r = 0.5 + t * 3.85;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      // Glossy bead / wide / sparkle / teary_gloss / side_glint / soft_droop parametric eye
      const isWide = expr.eyeShape === 'wide';
      const isSparkle = expr.eyeShape === 'sparkle';
      const isTeary = expr.eyeShape === 'teary_gloss';
      const isSideGlint = expr.eyeShape === 'side_glint';
      const isDroop = expr.eyeShape === 'soft_droop';

      const baseRx = isWide ? 4.3 : isTeary ? 3.85 : isSparkle ? 3.7 : isSideGlint ? 3.6 : 3.2;
      const baseRy = isWide ? 4.7 : isTeary ? 4.45 : isSparkle ? 4.2 : isSideGlint ? 3.3 : 3.9;
      const openRy = Math.max(1.25, baseRy * clamp(open, 0.22, 1.38));
      const squintLift = squint * 1.55;
      const clippedRy = Math.max(1.1, openRy - squintLift * 0.45);

      ctx.save();

      if (isWide) {
        // Painterly wide startled eye: soft warm sclera + upper lid shadow + crisp iris + dual catchlight
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex, eyeCenterY, baseRx, clippedRy, 0, 0, Math.PI * 2);
        ctx.fillStyle = grey ? '#F4F6F8' : '#FFFDF8';
        ctx.fill();

        ctx.save();
        ctx.clip();
        // Subtle warm upper-lid shadow inside sclera so eye never looks like a flat white sticker
        const scleraShade = ctx.createLinearGradient(ex, eyeCenterY - clippedRy, ex, eyeCenterY + clippedRy);
        scleraShade.addColorStop(0, grey ? 'rgba(68,74,80,0.20)' : 'rgba(92, 60, 44, 0.18)');
        scleraShade.addColorStop(0.32, 'rgba(92, 60, 44, 0)');
        ctx.fillStyle = scleraShade;
        ctx.fillRect(ex - baseRx - 1, eyeCenterY - clippedRy - 1, baseRx * 2 + 2, clippedRy * 2 + 2);

        // Contracted startled iris with warm rim and crisp catchlight
        const pupilR = clamp(2.15 * expr.pupilScale, 1.2, 2.95);
        const px = ex + gazeShiftX * 0.82;
        const py = eyeCenterY + gazeShiftY * 0.82;
        ctx.fillStyle = inkHex;
        ctx.beginPath();
        ctx.arc(px, py, pupilR, 0, Math.PI * 2);
        ctx.fill();

        if (!grey && pupilR > 1.45) {
          ctx.fillStyle = 'rgba(138, 88, 62, 0.42)';
          ctx.beginPath();
          ctx.arc(px, py + pupilR * 0.34, pupilR * 0.56, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px - pupilR * 0.36, py - pupilR * 0.36, Math.max(0.65, pupilR * 0.34), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Crisp tapered upper-heavy outer contour
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.65 * inkScale;
        ctx.beginPath();
        ctx.ellipse(ex, eyeCenterY, baseRx, clippedRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 2.15 * inkScale;
        ctx.beginPath();
        ctx.ellipse(ex, eyeCenterY, baseRx, clippedRy, 0, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      } else {
        // Clip to the organic eye aperture (allows crisp upper-lid half-close & lower-lid cheek squint)
        ctx.save();
        ctx.beginPath();
        const topLidY = eyeCenterY - openRy;
        const botLidY = eyeCenterY + openRy - squintLift * 1.15;
        const halfH = Math.max(0.8, (botLidY - topLidY) * 0.5);
        const midY = (topLidY + botLidY) * 0.5;
        ctx.ellipse(ex, midY, baseRx + 0.3, halfH + 0.25, 0, 0, Math.PI * 2);
        ctx.clip();

        // Soft warm sclera edge peek on sly side-glint eyes
        if (isSideGlint) {
          ctx.fillStyle = grey ? '#EEF1F4' : '#FFFBF3';
          ctx.fillRect(ex - baseRx - 1, midY - halfH - 1, baseRx * 2 + 2, halfH * 2 + 2);
        }

        // Dark espresso iris body shifted by gaze
        const irisScale = isSideGlint ? 0.88 : 1.0;
        const irisRx = baseRx * clamp(expr.pupilScale, 0.72, 1.18) * irisScale;
        const irisRy = baseRy * clamp(expr.pupilScale, 0.72, 1.18) * irisScale;
        const ix = ex + gazeShiftX * (isSideGlint ? 1.18 : 1.0);
        const iy = eyeCenterY + gazeShiftY;

        ctx.fillStyle = inkHex;
        ctx.beginPath();
        ctx.ellipse(ix, iy, irisRx, irisRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm roast lower iris reflection crescent
        if (!grey && open > 0.42) {
          ctx.fillStyle = isSparkle
            ? 'rgba(244, 198, 114, 0.54)'
            : isTeary
              ? 'rgba(168, 214, 245, 0.52)'
              : 'rgba(138, 88, 62, 0.45)';
          ctx.beginPath();
          ctx.ellipse(ix, iy + irisRy * 0.42, irisRx * 0.65, irisRy * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Catchlights
        if (isSparkle) {
          ctx.fillStyle = grey ? '#FFFFFF' : '#FFF7D6';
          drawFourPointStar(ctx, ix - 0.55, iy - 0.8, 2.35, 0.72);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ix + 1.35, iy + 1.25, 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else if (isTeary) {
          // Big luminous double catchlights for sincere emotional eyes
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ix - irisRx * 0.34, iy - irisRy * 0.34, Math.min(1.5, irisRx * 0.42), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.beginPath();
          ctx.arc(ix + irisRx * 0.34, iy + irisRy * 0.28, 0.82, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#FFFDF7';
          ctx.beginPath();
          ctx.arc(
            ix - irisRx * 0.34,
            iy - irisRy * 0.38,
            Math.min(1.2, irisRx * 0.36),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Emotional eye-moisture tear meniscus & crystalline lower rim shimmer
        const effMoisture = isTeary ? Math.max(0.72, eyeMoisture) : eyeMoisture;
        if (effMoisture > 0.16 && open > 0.35) {
          const moistAlpha = Math.min(0.88, effMoisture * 0.88);
          ctx.strokeStyle = grey
            ? `rgba(240, 245, 250, ${moistAlpha.toFixed(3)})`
            : `rgba(232, 247, 255, ${moistAlpha.toFixed(3)})`;
          ctx.lineWidth = (1.15 + effMoisture * 0.65) * inkScale;
          ctx.beginPath();
          ctx.arc(ix, iy + irisRy * 0.14, irisRx * 0.72, Math.PI * 0.16, Math.PI * 0.84);
          ctx.stroke();

          if (effMoisture > 0.42) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(moistAlpha * 0.94).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(
              ix + sideSign * irisRx * 0.44,
              iy + irisRy * 0.36,
              0.72 + effMoisture * 0.35,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
        ctx.restore();

        // Expressive upper eyelid arc when half-lidded, soft-drooped, or side-glint
        const lidSlant = isDroop ? sideSign * 0.95 : isSideGlint ? -sideSign * 0.55 : 0;
        const lidTopY = eyeCenterY - openRy;
        if (open < 0.78 || isDroop || isSideGlint) {
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = (open < 0.68 || isDroop || isSideGlint ? 2.05 : 1.5) * inkScale;
          ctx.beginPath();
          ctx.moveTo(ex - baseRx - 0.5, lidTopY + 1.35 - lidSlant);
          ctx.quadraticCurveTo(ex, lidTopY - 0.3, ex + baseRx + 0.5, lidTopY + 1.35 + lidSlant);
          ctx.stroke();
        }

        // Lower lid squint cheek-push arc when squinting / smirking / skeptical
        if (squint > 0.22 || isSideGlint) {
          const lowerY = eyeCenterY + openRy - squintLift * 1.1;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 1.35 * inkScale;
          ctx.beginPath();
          ctx.moveTo(ex - baseRx + 0.2, lowerY + 0.65);
          ctx.quadraticCurveTo(ex, lowerY - 0.8 * Math.max(squint, 0.25), ex + baseRx - 0.2, lowerY + 0.65);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Adaptive Expressive Eyebrow — clamped safely below bangs on every body shape
    const browDrive = Math.max(
      Math.abs(spec.browH - 0.08),
      Math.abs(spec.browTilt) * 1.4,
      browFurrow * 1.35,
      squint > 0.26 ? (squint - 0.22) * 1.1 : 0,
      open < 0.68 && expr.eyeShape !== 'happy_arc' && expr.eyeShape !== 'tight_squeeze'
        ? (0.72 - open) * 1.1
        : 0
    );
    const browAlpha = clamp((browDrive - 0.14) / 0.26, 0, 1);
    if (browAlpha > 0.04) {
      const browBaseY = Math.max(browSafeMinY, -6.7 - spec.browH * 3.1);
      const browHalfW = 3.45;
      const innerDrop = spec.browTilt * 2.15;
      const outerDrop = -spec.browTilt * 1.05;
      const innerX = ex - sideSign * browHalfW;
      const outerX = ex + sideSign * browHalfW;
      const archLift = -0.75 - Math.max(0, spec.browH) * 0.72 - Math.max(0, spec.browTilt) * 0.38;

      ctx.save();
      ctx.globalAlpha *= browAlpha;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = (1.6 + browAlpha * 0.35) * inkScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(innerX, browBaseY + innerDrop);
      ctx.quadraticCurveTo(ex, browBaseY + archLift, outerX, browBaseY + outerDrop);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3b. Refined Inner Glabella Brow-Furrow Crease (cleanly spaced, never cramped)
  if (browFurrow > 0.2) {
    const midBrowX = (leftEyeX + rightEyeX) * 0.5 + 0.35;
    const avgBrowH = (expr.browLeftHeight + expr.browRightHeight) * 0.5;
    const furrowY = Math.max(browSafeMinY + 1.2, -5.4 - avgBrowH * 2.5);
    const furrowAlpha = Math.min(0.62, (browFurrow - 0.16) * 0.72);
    ctx.save();
    ctx.strokeStyle = grey
      ? `rgba(68, 74, 80, ${furrowAlpha.toFixed(3)})`
      : `rgba(98, 62, 46, ${furrowAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.1 * inkScale;
    ctx.lineCap = 'round';
    const spread = 2.05 - browFurrow * 0.25;
    ctx.beginPath();
    ctx.moveTo(midBrowX - spread, furrowY - 1.2);
    ctx.quadraticCurveTo(midBrowX - spread * 0.72, furrowY + 0.2, midBrowX - spread * 0.92, furrowY + 1.5);
    ctx.moveTo(midBrowX + spread, furrowY - 1.2);
    ctx.quadraticCurveTo(midBrowX + spread * 0.72, furrowY + 0.2, midBrowX + spread * 0.92, furrowY + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Parametric Mouth (10 crisp expressive topologies)
  const cx = 0.65 + expr.mouthSkew * 1.85;
  const cy = 5.15 + expr.mouthOpen * 0.65 - mouthPucker * 0.42;
  const puckerWidthScale = 1 - mouthPucker * 0.34;
  const hw = 4.35 * clamp(expr.mouthWidth, 0.5, 1.5) * puckerWidthScale;
  const curve = clamp(expr.mouthCurve, -1, 1);
  const mOpen = clamp(expr.mouthOpen, 0, 1);
  const skewY = expr.mouthSkew * 1.85;
  const mouthInterior = grey ? '#636B73' : '#7E3530';
  const tongueFill = grey ? '#9EA6AE' : '#DE7B74';

  ctx.save();
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr.mouthShape === 'o_sip') {
    const rx = Math.max(1.8, (2.1 + mOpen * 2.2) * clamp(expr.mouthWidth, 0.7, 1.35));
    const ry = Math.max(2.0, 2.3 + mOpen * 3.4);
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
    ctx.lineWidth = 1.95 * inkScale;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.5, rx, ry, expr.mouthSkew * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expr.mouthShape === 'whistle') {
    // Cute puckered whistle lip curl + tiny O opening
    const rx = Math.max(1.55, 1.95 + mOpen * 0.8);
    const ry = Math.max(1.65, 2.05 + mOpen * 0.9);
    ctx.fillStyle = mouthInterior;
    ctx.beginPath();
    ctx.ellipse(cx + 0.5, cy + 0.2, rx, ry, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.9 * inkScale;
    ctx.stroke();
    // Little puckered cheek tuck beside whistle
    ctx.lineWidth = 1.3 * inkScale;
    ctx.beginPath();
    ctx.arc(cx - rx - 1.3, cy + 0.2, 1.4, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  } else if (expr.mouthShape === 'yawn') {
    // Big tall cozy yawn with warm depth & rosy tongue cushion
    const rx = Math.max(2.6, 3.0 + mOpen * 1.8) * clamp(expr.mouthWidth, 0.75, 1.25);
    const ry = Math.max(3.6, 3.8 + mOpen * 3.8);
    const traceYawn = () => {
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1.0, rx, ry, 0, 0, Math.PI * 2);
    };
    ctx.fillStyle = mouthInterior;
    traceYawn();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = tongueFill;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.0 + ry * 0.54, rx * 0.82, ry * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.0 * inkScale;
    traceYawn();
    ctx.stroke();
  } else if (expr.mouthShape === 'beaming_d') {
    // Classic joyful crisp D-grin with warm ivory top teeth & rosy tongue
    const dW = Math.max(4.4, hw * 1.15);
    const dH = Math.max(3.8, 3.6 + mOpen * 4.4);
    const topY = cy - 1.3;
    const traceD = () => {
      ctx.beginPath();
      ctx.moveTo(cx - dW, topY - skewY * 0.35);
      ctx.quadraticCurveTo(cx, topY + 0.7, cx + dW, topY + skewY * 0.35);
      ctx.bezierCurveTo(cx + dW * 0.92, topY + dH * 1.15, cx - dW * 0.92, topY + dH * 1.15, cx - dW, topY - skewY * 0.35);
      ctx.closePath();
    };
    ctx.fillStyle = mouthInterior;
    traceD();
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Rosy tongue along bottom curve
    ctx.fillStyle = tongueFill;
    ctx.beginPath();
    ctx.ellipse(cx, topY + dH * 0.88, dW * 0.68, dH * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    // Clean curved warm-cream top teeth band
    ctx.fillStyle = grey ? '#F4F6F8' : '#FFFBF5';
    ctx.fillRect(cx - dW, topY - 1.2, dW * 2, 2.35);
    ctx.restore();
    ctx.lineWidth = 1.95 * inkScale;
    traceD();
    ctx.stroke();
  } else if (expr.mouthShape === 'gritted') {
    // Expressive clenched teeth grimace (fierce hustle / shocked freeze)
    const gW = Math.max(4.4, hw * 1.08);
    const gH = Math.max(2.6, 2.3 + mOpen * 2.4);
    const topY = cy - gH * 0.45;
    ctx.fillStyle = grey ? '#F2F5F7' : '#FFFBF4';
    ctx.beginPath();
    ctx.roundRect(cx - gW, topY, gW * 2, gH, gH * 0.44);
    ctx.fill();
    ctx.lineWidth = 1.85 * inkScale;
    ctx.stroke();
    // Center horizontal bite line + crisp subtle tooth dividers
    ctx.lineWidth = 1.05 * inkScale;
    ctx.beginPath();
    ctx.moveTo(cx - gW + 1.4, topY + gH * 0.5);
    ctx.lineTo(cx + gW - 1.4, topY + gH * 0.5);
    for (const fx of [-0.42, 0, 0.42]) {
      ctx.moveTo(cx + fx * gW, topY + 0.6);
      ctx.lineTo(cx + fx * gW, topY + gH - 0.6);
    }
    ctx.stroke();
  } else if (expr.mouthShape === 'cat') {
    const dip = 2.6 + Math.max(0, curve) * 1.5;
    if (mOpen > 0.22) {
      ctx.fillStyle = tongueFill;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.38, cy + 0.5);
      ctx.quadraticCurveTo(cx, cy + 1.5 + mOpen * 4.8, cx + hw * 0.38, cy + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.65 * inkScale;
      ctx.stroke();
    }
    ctx.lineWidth = 2.05 * inkScale;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - 0.5 - skewY * 0.4);
    ctx.quadraticCurveTo(cx - hw * 0.48, cy + dip, cx, cy - 0.2);
    ctx.quadraticCurveTo(cx + hw * 0.48, cy + dip, cx + hw, cy - 0.5 + skewY * 0.4);
    ctx.stroke();
  } else if (expr.mouthShape === 'wavy') {
    const amp = 1.45 + mOpen * 1.65;
    ctx.lineWidth = 2.05 * inkScale;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + skewY * 0.3);
    ctx.bezierCurveTo(cx - hw * 0.55, cy - amp, cx - hw * 0.15, cy + amp, cx, cy);
    ctx.bezierCurveTo(cx + hw * 0.15, cy - amp, cx + hw * 0.55, cy + amp, cx + hw, cy - skewY * 0.3);
    ctx.stroke();
  } else if (expr.mouthShape === 'tongue') {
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
    ctx.lineWidth = 1.65 * inkScale;
    ctx.stroke();

    ctx.lineWidth = 1.05 * inkScale;
    ctx.beginPath();
    ctx.moveTo(tongueX, midY + 0.4);
    ctx.lineTo(tongueX, midY + tongueH * 0.62);
    ctx.stroke();

    ctx.lineWidth = 2.15 * inkScale;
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
      ctx.lineWidth = 1.75 * inkScale;
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.05 * inkScale;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.88, leftY);
      ctx.quadraticCurveTo(cx, cy + curve * 1.2, cx + hw * 0.88, rightY);
      ctx.stroke();
    }
  } else {
    // 'curve' — flagship expressive smile / frown / open laugh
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
      ctx.fillStyle = tongueFill;
      ctx.beginPath();
      ctx.ellipse(cx, lowerCtrlY - 0.6, hw * 0.64, openDepth * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      if (curve > 0.25 && mOpen > 0.34) {
        ctx.fillStyle = grey ? '#F4F6F8' : '#FFFBF5';
        ctx.fillRect(cx - hw * 0.72, Math.min(leftY, rightY) - 1.2, hw * 1.44, 2.35);
      }
      ctx.restore();

      traceOpenMouth();
      ctx.lineWidth = 1.95 * inkScale;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.lineWidth = 1.95 * inkScale;
      ctx.beginPath();
      ctx.moveTo(cx - hw, leftY);
      ctx.quadraticCurveTo(cx, midY, cx + hw, rightY);
      ctx.stroke();

      if (curve > 0.62) {
        ctx.lineWidth = 1.1 * inkScale;
        ctx.beginPath();
        ctx.arc(cx + hw + 1.1, rightY - 0.6, 1.0, Math.PI * 0.85, Math.PI * 1.45);
        ctx.stroke();
      }
    }
  }

  // Subtle plush lower-lip shadow crescent when mouthPucker is elevated
  if (mouthPucker > 0.24) {
    ctx.strokeStyle = grey
      ? `rgba(88, 96, 102, ${(mouthPucker * 0.42).toFixed(3)})`
      : `rgba(148, 86, 72, ${(mouthPucker * 0.45).toFixed(3)})`;
    ctx.lineWidth = 1.2 * inkScale;
    ctx.beginPath();
    ctx.arc(cx, cy + 3.4 + mOpen * 1.8, 1.8 + mouthPucker * 0.9, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders animated diegetic micro-tells (14 tells including lightbulb, exclamation,
 * flower_bloom, and gloom_lines) anchored cleanly in puppet space.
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
  const p = expr.tellPhase;
  const side = isFront ? 1 : -1;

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

    case 'exclamation': {
      const pop = 0.92 + Math.abs(Math.sin(p * 2.2)) * 0.16;
      ctx.translate(anchorX + side * 2, anchorY - 12);
      ctx.scale(pop, pop);
      ctx.rotate(side * 0.12);
      // Tapered crisp exclamation stroke
      ctx.fillStyle = grey ? '#ECEFF1' : '#FF8A72';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2.5, -8.5);
      ctx.quadraticCurveTo(0, -10.0, 2.5, -8.5);
      ctx.lineTo(1.5, 2.0);
      ctx.quadraticCurveTo(0, 3.0, -1.5, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 6.2, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'lightbulb': {
      const glow = 0.88 + Math.sin(p * 1.8) * 0.14;
      const bx = anchorX + side * 3;
      const by = anchorY - 13 + Math.sin(p * 1.2) * 1.8;
      ctx.translate(bx, by);
      ctx.scale(glow, glow);

      // Soft warm golden glow rays
      ctx.strokeStyle = grey ? 'rgba(235,240,245,0.75)' : 'rgba(255, 224, 118, 0.9)';
      ctx.lineWidth = 1.5;
      for (const a of [-2.4, -1.57, -0.74, 0.05, 3.09]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 7.8, Math.sin(a) * 7.8 - 1.5);
        ctx.lineTo(Math.cos(a) * 10.6, Math.sin(a) * 10.6 - 1.5);
        ctx.stroke();
      }

      // Bulb glass
      ctx.fillStyle = grey ? '#ECEFF1' : '#FFE478';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.arc(0, -1.8, 5.4, Math.PI * 0.72, Math.PI * 2.28);
      ctx.lineTo(2.4, 5.0);
      ctx.lineTo(-2.4, 5.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Screw base
      ctx.fillStyle = grey ? '#B2BCC2' : '#C89E72';
      ctx.beginPath();
      ctx.roundRect(-2.4, 5.0, 4.8, 3.2, 1.2);
      ctx.fill();
      ctx.stroke();

      // Crisp glass shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.arc(-1.8, -3.4, 1.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flower_bloom': {
      const petals = [
        { ox: 0, oy: -8, scale: 0.96, phaseOff: 0, col: grey ? '#E0E5E9' : '#F9C4CC' },
        { ox: side * 10, oy: -18, scale: 0.72, phaseOff: 1.4, col: grey ? '#CED6DC' : '#FBE39C' },
      ];
      for (const fl of petals) {
        const bob = Math.sin(p * 1.25 + fl.phaseOff) * 2.2;
        const rot = p * 0.45 + fl.phaseOff;
        ctx.save();
        ctx.translate(anchorX + fl.ox, anchorY + fl.oy + bob);
        ctx.rotate(rot);
        ctx.scale(fl.scale, fl.scale);
        ctx.fillStyle = fl.col;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.25;
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 2.5, 2.1, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = grey ? '#FFFFFF' : '#FFF4C8';
        ctx.beginPath();
        ctx.arc(0, 0, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'gloom_lines': {
      const sway = Math.sin(p * 0.9) * 1.2;
      const gx = anchorX - side * 2;
      const gy = crownAnchor.y + 4;
      ctx.strokeStyle = grey ? 'rgba(92, 102, 112, 0.72)' : 'rgba(96, 114, 146, 0.78)';
      ctx.lineWidth = 2.0;
      for (let i = 0; i < 3; i++) {
        const lx = gx + side * (i * 4.2);
        const top = gy - 10 + i * 2.2 + sway;
        const len = 14 + (i % 2) * 5;
        ctx.beginPath();
        ctx.moveTo(lx, top);
        ctx.lineTo(lx, top + len);
        ctx.stroke();
      }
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
      drawHeartPath(ctx, 0, 0, 6.2);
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
      ctx.beginPath();
      ctx.ellipse(-1.8, 3.8, 3.4, 2.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
