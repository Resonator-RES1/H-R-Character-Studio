import { buildCapsuleSvgPath, computeCapsuleMetrics } from './capsuleEngine';
import { DIRECTION_META } from './constants';
import { getCapsuleHalfWidthAtY, shadeHex } from './capsuleRenderer';
import type {
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleRigPreset,
  Direction4,
} from './types';

function f(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

function renderPuppetSvgLayers(
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>,
  showRig: boolean
): string {
  const { wardrobe, proportions, finish, physics } = preset;
  const m = computeCapsuleMetrics(proportions);
  const isFront = frame.orientation === 'FRONT_34';
  const isGrey = finish === 'GREYSCALE_STUDY';
  const ink = isGrey ? '#2A3136' : wardrobe.inkHex;
  const sw = wardrobe.inkWidth;

  const wool = isGrey ? '#D6DADE' : wardrobe.woolBaseHex;
  const feet = isGrey ? '#BFC5CB' : wardrobe.feetTintHex;
  const garment = isGrey ? '#B3BAC1' : wardrobe.garmentHex;
  const apron = isGrey ? '#89929B' : wardrobe.apronHex;
  const scarf = isGrey ? '#7A838C' : wardrobe.scarfOrBagHex;
  const hair = isGrey ? '#69727B' : wardrobe.hairHex;
  const hat = isGrey ? '#9DA6AF' : wardrobe.hatHex;

  const visible = (id: CapsuleLayerId) =>
    soloLayers.size > 0 ? soloLayers.has(id) : !hiddenLayers.has(id);

  const capsulePath = buildCapsuleSvgPath(m);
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
  const armFill = hasGarment ? garment : wool;
  const armSvg = (x: number, y: number, rotRad: number, isFar: boolean) => {
    const deg = (rotRad * 180) / Math.PI;
    const fill = isFar ? shadeHex(armFill, -16) : armFill;
    const handFill = isFar ? shadeHex(wool, -18) : wool;
    const len = m.armLength;
    const cuffY = len - 8.3;
    const cuffInner = hasGarment
      ? `<rect x="-8" y="${f(cuffY + 1.5)}" width="16" height="12" rx="4" fill="${handFill}"/>` +
        `<path d="M -9 ${f(cuffY - 3.6)} Q 0 ${f(cuffY - 1.0)} 9 ${f(cuffY - 3.6)} L 9 ${f(cuffY + 2.6)} Q 0 ${f(cuffY + 5.2)} -9 ${f(cuffY + 2.6)} Z" fill="${shadeHex(fill, -12)}" stroke="${ink}" stroke-width="${f(Math.max(1.1, sw * 0.62))}"/>`
      : '';
    const armClipId = `arm_clip_${frame.direction}_${isFar ? 'f' : 'n'}`;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})">
      <defs><clipPath id="${armClipId}"><rect x="-8" y="-6" width="16" height="${f(len + 10)}" rx="8"/></clipPath></defs>
      <rect x="-8" y="-6" width="16" height="${f(len + 10)}" rx="8" fill="${fill}"/>
      <g clip-path="url(#${armClipId})">${cuffInner}</g>
      <rect x="-8" y="-6" width="16" height="${f(len + 10)}" rx="8" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>
    </g>`;
  };

  for (const id of frame.drawOrder) {
    if (id === 'L01') {
      const s = frame.shadowScale;
      out.push(
        wrap(
          'L01',
          `<ellipse cx="0" cy="2" rx="${f(36 * proportions.capsuleWidth * s)}" ry="${f(10.5 * s)}" fill="#0C1214" opacity="0.34"/>`
        )
      );
    } else if (id === 'L02') {
      const ff = frame.nodes.farFoot;
      const nf = frame.nodes.nearFoot;
      const toePull = isFront ? 13.0 : 12.2;
      const heelPull = isFront ? -9.0 : -9.8;
      const footD = `M ${f(heelPull)} -1.2 C ${f(heelPull - 0.8)} -11.8 ${f(toePull - 3.0)} -11.8 ${f(toePull - 0.8)} -3.0 Q ${f(toePull + 1.4)} 2.2 ${f(toePull - 3.2)} 4.2 L ${f(heelPull + 2.4)} 4.2 Q ${f(heelPull - 0.5)} 4.0 ${f(heelPull)} -1.2 Z`;
      const footShadow = (node: typeof ff, bobY: number, isFar: boolean) => {
        if (bobY <= 0.6) return '';
        const liftNorm = Math.min(1, Math.max(0, bobY / 12));
        return `<ellipse cx="${f(node.x + 1.5)}" cy="${f((isFar ? -5.5 : 0.5) + 3.2)}" rx="${f(10.5 * (1 - liftNorm * 0.25) * node.scaleX)}" ry="${f(3.4 * (1 - liftNorm * 0.25) * node.scaleY)}" fill="#0C1214" opacity="${f(0.24 * (1 - liftNorm * 0.45))}"/>`;
      };
      const footG = (node: typeof ff, color: string) =>
        `<g transform="translate(${f(node.x)} ${f(node.y)}) rotate(${f((node.rotation * 180) / Math.PI)}) scale(${f(node.scaleX)} ${f(node.scaleY)})"><path d="${footD}" fill="${color}" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/></g>`;
      out.push(
        wrap(
          'L02',
          footShadow(ff, frame.farFootBobY, true) +
            footShadow(nf, frame.nearFootBobY, false) +
            footG(ff, shadeHex(feet, -20)) +
            footG(nf, feet)
        )
      );
    } else if (id === 'L03' && wardrobe.hairBackStyle !== 'none') {
      const com = frame.nodes.bodyCom;
      const deg = ((frame.waddleRollRad + frame.hairLagRad * 0.55) * 180) / Math.PI;
      const hasHat = wardrobe.hatStyle !== 'none';
      const topY = m.crownLocalY - (hasHat ? 0.5 : 3.5);
      const cheekW = m.cheekHalfW + (hasHat ? 2.0 : 3.8);
      const baseW = m.baseHalfW + (hasHat ? 1.5 : 3.0);
      const style = wardrobe.hairBackStyle;
      let pathD = '';
      let bunsSvg = '';
      if (style === 'soft_bob') {
        const hemY = m.faceLocalY + 29;
        pathD = `M 0 ${f(topY)} C ${f(cheekW * 0.78)} ${f(topY)} ${f(cheekW * 1.03)} ${f(topY + 22)} ${f(cheekW * 1.02)} ${f(hemY - 6)} Q ${f(cheekW * 0.96)} ${f(hemY + 10)} ${f(cheekW * 0.58)} ${f(hemY + 12)} Q 0 ${f(hemY + 16)} ${f(-cheekW * 0.58)} ${f(hemY + 12)} Q ${f(-cheekW * 0.96)} ${f(hemY + 10)} ${f(-cheekW * 1.02)} ${f(hemY - 6)} C ${f(-cheekW * 1.03)} ${f(topY + 22)} ${f(-cheekW * 0.78)} ${f(topY)} 0 ${f(topY)} Z`;
      } else if (style === 'long_curtain') {
        const hemY = m.bottomLocalY - 12;
        pathD = `M 0 ${f(topY)} C ${f(cheekW * 0.8)} ${f(topY)} ${f(baseW * 1.03)} ${f(topY + 34)} ${f(baseW * 1.01)} ${f(hemY - 6)} Q ${f(baseW * 0.86)} ${f(hemY + 9)} ${f(baseW * 0.52)} ${f(hemY + 5)} Q ${f(baseW * 0.2)} ${f(hemY + 11)} 0 ${f(hemY + 7)} Q ${f(-baseW * 0.2)} ${f(hemY + 11)} ${f(-baseW * 0.52)} ${f(hemY + 5)} Q ${f(-baseW * 0.86)} ${f(hemY + 9)} ${f(-baseW * 1.01)} ${f(hemY - 6)} C ${f(-baseW * 1.03)} ${f(topY + 34)} ${f(-cheekW * 0.8)} ${f(topY)} 0 ${f(topY)} Z`;
      } else if (style === 'low_buns') {
        const hemY = m.faceLocalY + 22;
        bunsSvg = [-1, 1]
          .map((side) => {
            const isNearSide = isFront ? side === -1 : side === 1;
            const bx = side * (cheekW * (isNearSide ? 0.9 : 0.8)) + (isFront ? 2.5 : -2.5);
            const by = m.faceLocalY + (isNearSide ? 14 : 11);
            const br = isNearSide ? 12.6 : 11.0;
            return `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(br)}" fill="${hair}" stroke="${ink}" stroke-width="${f(sw)}"/>`;
          })
          .join('');
        pathD = `M 0 ${f(topY)} C ${f(cheekW * 0.78)} ${f(topY)} ${f(cheekW * 0.98)} ${f(topY + 20)} ${f(cheekW * 0.96)} ${f(hemY - 4)} Q ${f(cheekW * 0.5)} ${f(hemY + 11)} 0 ${f(hemY + 10)} Q ${f(-cheekW * 0.5)} ${f(hemY + 11)} ${f(-cheekW * 0.96)} ${f(hemY - 4)} C ${f(-cheekW * 0.98)} ${f(topY + 20)} ${f(-cheekW * 0.78)} ${f(topY)} 0 ${f(topY)} Z`;
      } else {
        const hemY = m.faceLocalY + 22;
        pathD = `M 0 ${f(topY)} C ${f(cheekW * 0.74)} ${f(topY)} ${f(cheekW * 1.05)} ${f(topY + 16)} ${f(cheekW * 1.02)} ${f(m.faceLocalY + 4)} Q ${f(cheekW * 1.12)} ${f(m.faceLocalY + 19)} ${f(cheekW * 0.82)} ${f(hemY + 8)} Q ${f(cheekW * 0.36)} ${f(hemY + 14)} 0 ${f(hemY + 10)} Q ${f(-cheekW * 0.36)} ${f(hemY + 14)} ${f(-cheekW * 0.82)} ${f(hemY + 8)} Q ${f(-cheekW * 1.12)} ${f(m.faceLocalY + 19)} ${f(-cheekW * 1.02)} ${f(m.faceLocalY + 4)} C ${f(-cheekW * 1.05)} ${f(topY + 16)} ${f(-cheekW * 0.74)} ${f(topY)} 0 ${f(topY)} Z`;
      }
      out.push(
        wrap(
          'L03',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(frame.squashX)} ${f(frame.squashY)})">${bunsSvg}<path d="${pathD}" fill="${hair}" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/></g>`
        )
      );
    } else if (id === 'L04') {
      const l = frame.layers.L04;
      out.push(wrap('L04', armSvg(l.x, l.y, l.rotation, true)));
    } else if (id === 'L05') {
      const com = frame.nodes.bodyCom;
      const deg = (com.rotation * 180) / Math.PI;
      out.push(
        wrap(
          'L05',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">
            <path d="${capsulePath}" fill="${wool}" stroke="${ink}" stroke-width="${f(sw)}" stroke-linejoin="round"/>
          </g>`
        )
      );
    } else if (id === 'L06' && hasGarment) {
      const com = frame.nodes.bodyCom;
      const deg = (com.rotation * 180) / Math.PI;
      const style = wardrobe.garmentStyle;
      const collarY = m.chestLocalY - (style === 'turtleneck' ? 11 : 7) + (isFront ? 0 : -1.5);
      const collarDrop = isFront ? (style === 'cardigan' ? 11.5 : 9.0) : -3.5;
      const cx = isFront ? 9.0 : -7.5;
      const collarHW = getCapsuleHalfWidthAtY(m, collarY) + 1.5;
      const hemY = m.bottomLocalY + 5;
      const rollW = collarHW + 2.8;
      const rollDrop = isFront ? 10 : -3.2;
      const collarDetail =
        style === 'turtleneck'
          ? `<path d="M ${f(-rollW)} ${f(collarY - 5)} Q ${f(cx)} ${f(collarY + rollDrop - 10)} ${f(rollW)} ${f(collarY - 5)} Q ${f(rollW + 2.6)} ${f(collarY + 1.5)} ${f(rollW - 1)} ${f(collarY + 6.5)} Q ${f(cx)} ${f(collarY + rollDrop + 5.5)} ${f(-rollW + 1)} ${f(collarY + 6.5)} Q ${f(-rollW - 2.6)} ${f(collarY + 1.5)} ${f(-rollW)} ${f(collarY - 5)} Z" fill="${shadeHex(garment, 6)}" stroke="${ink}" stroke-width="${f(sw * 0.92)}"/>`
          : '';
      out.push(
        wrap(
          'L06',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">
            <g clip-path="url(#${clipId})">
              <path d="M ${f(-m.baseHalfW - 8)} ${f(collarY)} Q ${f(cx)} ${f(collarY + collarDrop)} ${f(m.baseHalfW + 8)} ${f(collarY)} L ${f(m.baseHalfW + 8)} ${f(hemY)} L ${f(-m.baseHalfW - 8)} ${f(hemY)} Z" fill="${garment}"/>
              <path d="M ${f(-collarHW - 2)} ${f(collarY)} Q ${f(cx)} ${f(collarY + collarDrop)} ${f(collarHW + 2)} ${f(collarY)}" fill="none" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>
            </g>
            <path d="${capsulePath}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>
            ${collarDetail}
          </g>`
        )
      );
    } else if (id === 'L07' && (wardrobe.apronStyle !== 'none' || wardrobe.scarfOrBagStyle !== 'none')) {
      const com = frame.nodes.bodyCom;
      const deg = ((com.rotation + frame.apronLagRad * 0.22) * 180) / Math.PI;
      const waistY = m.chestLocalY + 12;
      const bottomY = m.bottomLocalY + 2;
      const cx = isFront ? 7.0 : -8.0;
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
            : `<path d="M ${f(-shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} 17 ${f(waistY + 4)}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>` +
              `<path d="M ${f(-shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} 17 ${f(waistY + 4)}" fill="none" stroke="${shadeHex(apron, 4)}" stroke-width="3.4" stroke-linecap="round"/>` +
              `<path d="M ${f(shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} -20 ${f(waistY + 4)}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>` +
              `<path d="M ${f(shoulderEdgeHW)} ${f(shoulderExitY)} Q ${f(cx * 0.72)} ${f(m.chestLocalY + 2)} -20 ${f(waistY + 4)}" fill="none" stroke="${shadeHex(apron, 4)}" stroke-width="3.4" stroke-linecap="round"/>`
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
        const sy = m.chestLocalY - 3 + (isFront ? 0 : -1.5);
        const scarfHW = getCapsuleHalfWidthAtY(m, sy) + 3.2;
        const arcDrop = isFront ? 10.5 : -3.5;
        const tx = isFront ? 15.5 : -13.0;
        const frontTailAndKnot = isFront
          ? `<path d="M ${f(tx - 7)} ${f(sy + 7.5)} Q ${f(tx - 8)} ${f(sy + 19.5)} ${f(tx - 7.5)} ${f(sy + 29.5)} Q ${f(tx)} ${f(sy + 32.3)} ${f(tx + 7.5)} ${f(sy + 29.5)} Q ${f(tx + 8)} ${f(sy + 19.5)} ${f(tx + 7)} ${f(sy + 7.5)} Z" fill="${scarf}" stroke="${ink}" stroke-width="${f(sw * 0.9)}"/>`
          : '';
        const frontKnot = isFront
          ? `<ellipse cx="${f(tx)}" cy="${f(sy + arcDrop * 0.72 + 2)}" rx="8.2" ry="6.2" fill="${shadeHex(scarf, 8)}" stroke="${ink}" stroke-width="${f(sw * 0.85)}"/>`
          : '';
        parts.push(
          frontTailAndKnot +
            `<path d="M ${f(-scarfHW)} ${f(sy - 5.5)} Q 0 ${f(sy + arcDrop - 9)} ${f(scarfHW)} ${f(sy - 5.5)} Q ${f(scarfHW + 3.2)} ${f(sy + 2.5)} ${f(scarfHW - 1)} ${f(sy + 8.5)} Q 0 ${f(sy + arcDrop + 8.5)} ${f(-scarfHW + 1)} ${f(sy + 8.5)} Q ${f(-scarfHW - 3.2)} ${f(sy + 2.5)} ${f(-scarfHW)} ${f(sy - 5.5)} Z" fill="${scarf}" stroke="${ink}" stroke-width="${f(sw * 0.92)}"/>` +
            frontKnot
        );
      } else if (wardrobe.scarfOrBagStyle === 'crossbody_satchel') {
        const startY = m.chestLocalY - 9;
        const endY = m.bottomLocalY - 12;
        const startX = (isFront ? -1 : 1) * (getCapsuleHalfWidthAtY(m, startY) + 3);
        const endX = (isFront ? 1 : -1) * getCapsuleHalfWidthAtY(m, endY) * 0.64;
        const bagX = isFront ? endX : endX - 2.5;
        const ctrlX = isFront ? 8.5 : -7.5;
        const ctrlY = (startY + endY) * 0.5 + (isFront ? 7 : -2);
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

      out.push(
        wrap(
          'L07',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">${parts.join('')}</g>`
        )
      );
    } else if (id === 'L08' && isFront && wardrobe.faceStyle !== 'none') {
      const l = frame.layers.L08;
      const deg = (l.rotation * 180) / Math.PI;
      const eyeSpread = 12.2;
      const leftEyeX = -eyeSpread * 0.94;
      const rightEyeX = eyeSpread * 0.92;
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
    } else if (id === 'L09' && isFront && wardrobe.hairFrontStyle !== 'none') {
      const com = frame.nodes.bodyCom;
      const deg = ((com.rotation + frame.hairLagRad * 0.22) * 180) / Math.PI;
      const hasHat = wardrobe.hatStyle !== 'none';
      const topY = m.crownLocalY - (hasHat ? 0.5 : 1.5);
      const edgeY = m.faceLocalY - 7 + frame.faceParallaxY * 0.25;
      const domeW = getCapsuleHalfWidthAtY(m, edgeY) + (hasHat ? 1.5 : 2.8);
      const px = frame.faceParallaxX * 0.45;
      const partShiftX = 8.0 + px;
      let hairFrontSvg = '';
      if (wardrobe.hairFrontStyle === 'tuft_curl') {
        const cyOff = hasHat ? 5.5 : 0;
        const tx = 6.5 + px;
        hairFrontSvg = `<path d="M ${f(-10 + tx)} ${f(topY + 22 + cyOff)} Q ${f(-4 + tx)} ${f(topY + 5 + cyOff)} ${f(8 + tx)} ${f(topY + 9 + cyOff)} Q ${f(17 + tx)} ${f(topY + 13 + cyOff)} ${f(11 + tx)} ${f(topY + 23 + cyOff)} Q ${f(4 + tx)} ${f(topY + 20 + cyOff)} ${f(-1 + tx)} ${f(topY + 26 + cyOff)} Q ${f(-8 + tx)} ${f(topY + 25 + cyOff)} ${f(-10 + tx)} ${f(topY + 22 + cyOff)} Z" fill="${hair}" stroke="${ink}" stroke-width="${f(sw * 0.92)}" stroke-linejoin="round"/>`;
      } else {
        const bottomEdge =
          wardrobe.hairFrontStyle === 'parted_fringe'
            ? `Q ${f(domeW * 0.68)} ${f(edgeY + 4)} ${f(partShiftX + 2.5)} ${f(edgeY - 7)} Q ${f(partShiftX - 1.5)} ${f(edgeY - 7.5)} ${f(partShiftX - 2.5)} ${f(edgeY - 6.5)} Q ${f(-domeW * 0.38)} ${f(edgeY + 6.5)} ${f(-domeW)} ${f(edgeY + 5)}`
            : wardrobe.hairFrontStyle === 'swoop_bangs'
              ? `Q ${f(domeW * 0.62)} ${f(edgeY - 2)} ${f(partShiftX + 6)} ${f(edgeY + 6.5)} Q ${f(partShiftX - 4)} ${f(edgeY - 4)} ${f(-domeW * 0.36 + px)} ${f(edgeY + 5.5)} Q ${f(-domeW * 0.72)} ${f(edgeY + 1)} ${f(-domeW)} ${f(edgeY + 5)}`
              : `Q ${f(domeW * 0.56)} ${f(edgeY + 3)} ${f(partShiftX)} ${f(edgeY + 2.5)} Q ${f(-domeW * 0.44)} ${f(edgeY + 3)} ${f(-domeW)} ${f(edgeY + 5)}`;
        hairFrontSvg = `<path d="M ${f(-domeW)} ${f(edgeY + 5)} C ${f(-domeW * 1.01)} ${f(topY + 14)} ${f(-m.topHalfW * 0.72)} ${f(topY)} 0 ${f(topY)} C ${f(m.topHalfW * 0.72)} ${f(topY)} ${f(domeW * 1.01)} ${f(topY + 14)} ${f(domeW)} ${f(edgeY + 5)} ${bottomEdge} Z" fill="${hair}" stroke="${ink}" stroke-width="${f(sw * 0.92)}" stroke-linejoin="round"/>`;
      }
      out.push(
        wrap(
          'L09',
          `<g transform="translate(${f(com.x)} ${f(com.y)}) rotate(${f(deg)}) scale(${f(com.scaleX)} ${f(com.scaleY)})">${hairFrontSvg}</g>`
        )
      );
    } else if (id === 'L10' && wardrobe.hatStyle !== 'none') {
      const crown = frame.nodes.crownAnchor;
      const deg = (crown.rotation * 180) / Math.PI;
      const w = (getCapsuleHalfWidthAtY(m, m.crownLocalY + 20) + 2.8) * 1.01;
      const cuffDrop = isFront ? 11.5 : -3.5;
      const crownBiasX = isFront ? 5.5 : -4.5;
      const isVisorHat = wardrobe.hatStyle === 'newsboy_cap' || wardrobe.hatStyle === 'barista_visor';
      const rearPeekBill =
        !isFront && isVisorHat
          ? `<path d="M ${f(w * 0.68)} 6.4 Q ${f(w * 1.33)} 3.8 ${f(w * 1.25)} -3.0 Q ${f(w * 1.01)} -0.5 ${f(w * 0.68)} 2.1 Z" fill="${shadeHex(hat, -18)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
          : '';
      const pomSvg =
        wardrobe.hatStyle === 'pom_beanie'
          ? `<circle cx="${isFront ? -4.5 : -2.0}" cy="-27.5" r="11.2" fill="${hat}" stroke="${ink}" stroke-width="${f(sw)}"/>`
          : '';
      const cuffTopY = isFront ? 0.5 : 3.5;
      const cuffBotY = isFront ? 11.5 : 13.0;
      const cuffSvg =
        wardrobe.hatStyle === 'pom_beanie'
          ? `<path d="M ${f(-w * 1.03)} ${f(cuffTopY)} Q ${f(crownBiasX * 0.65)} ${f(cuffDrop - 6.0)} ${f(w * 1.03)} ${f(cuffTopY)} Q ${f(w * 1.07)} ${f((cuffTopY + cuffBotY) * 0.5)} ${f(w * 0.96)} ${f(cuffBotY)} Q ${f(crownBiasX * 0.65)} ${f(cuffDrop + 6.5)} ${f(-w * 0.96)} ${f(cuffBotY)} Q ${f(-w * 1.07)} ${f((cuffTopY + cuffBotY) * 0.5)} ${f(-w * 1.03)} ${f(cuffTopY)} Z" fill="${shadeHex(hat, 8)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
          : isFront && isVisorHat
            ? `<path d="M ${f(-w * 0.4 + crownBiasX * 0.38)} 7.0 Q ${f(w * 0.36 + crownBiasX * 0.5)} ${f(cuffDrop + 12.2)} ${f(w * 1.13)} 7.9 Q ${f(w * 0.53 + crownBiasX * 0.4)} ${f(cuffDrop + 1.5)} ${f(-w * 0.4 + crownBiasX * 0.38)} 7.0 Z" fill="${shadeHex(hat, -14)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
            : !isFront && isVisorHat
              ? `<rect x="${f(crownBiasX * 0.85 - 12)}" y="-0.5" width="24" height="5.2" rx="2.6" fill="${shadeHex(hat, -16)}" stroke="${ink}" stroke-width="${f(sw)}"/>`
              : '';
      out.push(
        wrap(
          'L10',
          `<g transform="translate(${f(crown.x)} ${f(crown.y + 8)}) rotate(${f(deg)}) scale(${f(crown.scaleX)} ${f(crown.scaleY)})">
            ${rearPeekBill}
            ${pomSvg}
            <path d="M ${f(-w * 0.96)} 5.5 C ${f(-w * 0.96)} -23 ${f(w * 0.96)} -23 ${f(w * 0.96)} 5.5 Q ${f(crownBiasX * 0.55)} ${f(cuffDrop + 2)} ${f(-w * 0.96)} 5.5 Z" fill="${hat}" stroke="${ink}" stroke-width="${f(sw)}"/>
            ${cuffSvg}
          </g>`
        )
      );
    } else if (id === 'L11') {
      const l = frame.layers.L11;
      out.push(wrap('L11', armSvg(l.x, l.y, l.rotation, false)));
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
    const a = frame.orientationArrow;
    out.push(
      `<g data-overlay="skeleton" stroke-linecap="round">
        <line x1="${f(n.root.x)}" y1="${f(n.root.y)}" x2="${f(n.bodyCom.x)}" y2="${f(n.bodyCom.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.bodyCom.x)}" y1="${f(n.bodyCom.y)}" x2="${f(n.chestCrossbar.x)}" y2="${f(n.chestCrossbar.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.chestCrossbar.x)}" y1="${f(n.chestCrossbar.y)}" x2="${f(n.headFace.x)}" y2="${f(n.headFace.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(n.headFace.x)}" y1="${f(n.headFace.y)}" x2="${f(n.crownAnchor.x)}" y2="${f(n.crownAnchor.y)}" stroke="#5FD1C4" stroke-width="2.4"/>
        <line x1="${f(a.originX)}" y1="${f(a.originY)}" x2="${f(a.tipX)}" y2="${f(a.tipY)}" stroke="#7DF0E2" stroke-width="5"/>
        <circle cx="${f(n.root.x)}" cy="${f(n.root.y)}" r="5" fill="#E8883C" stroke="#182426" stroke-width="1.6"/>
        <circle cx="${f(n.bodyCom.x)}" cy="${f(n.bodyCom.y)}" r="6" fill="#E8883C" stroke="#182426" stroke-width="1.6"/>
        <circle cx="${f(n.headFace.x)}" cy="${f(n.headFace.y)}" r="6" fill="#E8883C" stroke="#182426" stroke-width="1.6"/>
        <circle cx="${f(n.crownAnchor.x)}" cy="${f(n.crownAnchor.y)}" r="5" fill="#E8883C" stroke="#182426" stroke-width="1.6"/>
      </g>`
    );
  }

  return out.join('\n');
}

/** Exports the active 4-way (or single-direction) Style 4 Felted Wool Capsule turnaround as standalone vector SVG */
export function renderStyle4VectorSvgSheet(params: {
  cw: number;
  ch: number;
  views: { dir: Direction4; cx: number; floorY: number; scale: number; frame: CapsuleEvaluatedFrame }[];
  preset: CapsuleRigPreset;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  showRig: boolean;
}): string {
  const { cw, ch, views, preset, hiddenLayers, soloLayers, layerOpacity, showRig } = params;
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
        showRig
      );
      return `<g data-direction="${v.dir}">
        <ellipse cx="${f(v.cx)}" cy="${f(v.floorY)}" rx="${f(54 * v.scale)}" ry="${f(18 * v.scale)}" fill="none" stroke="#52B3A6" stroke-opacity="0.3"/>
        <g transform="translate(${f(v.cx)} ${f(v.floorY)}) scale(${f(v.scale * mirror)} ${f(v.scale)})">
          ${body}
        </g>
        <text x="${f(v.cx)}" y="${f(v.floorY + 18 * v.scale + 18)}" text-anchor="middle" fill="#F7F1E5" font-family="monospace" font-size="11">${meta.code}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}">
  <rect width="100%" height="100%" fill="#0E1617"/>
  ${groups}
</svg>`;
}
