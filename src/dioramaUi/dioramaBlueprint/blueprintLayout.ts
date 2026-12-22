/**
 * Hearth & Roast — Deterministic Two-Rail Blueprint Callout & Elbow Leader-Line Solver
 *
 * Pure headless 2D layout math (zero DOM/React/PixiJS) arranging callout pills
 * along fixed left & right vertical rails pinned 16px inside the viewport edges,
 * enforcing a minimum 12px vertical gap and clean two-segment elbow leader lines
 * that never cross the center of the 3D specimen.
 */

import type { ProjectedBlueprintAnchor } from './materialSlot';

export interface BlueprintCalloutLayoutNode {
  slotId: string;
  side: 'left' | 'right';
  anchorX: number;
  anchorY: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  /** Two-segment elbow polyline: `[connect (pill inner edge) -> elbow -> anchor (3D pin)]` */
  elbowX: number;
  elbowY: number;
  connectX: number;
  connectY: number;
}

export interface BlueprintLayoutBounds {
  width: number;
  height: number;
  cardWidth?: number;
  cardHeight?: number;
  /** Minimum vertical gap (px) between adjacent pills on the same rail (default: 12) */
  minVerticalGap?: number;
  /** Safe top inset below header (default: 84 = header + 24px clearance) */
  topSafeMargin?: number;
  /** Safe bottom inset above bottom toolbar (default: 118 = toolbar + 64px clearance) */
  bottomSafeMargin?: number;
  /** Horizontal rail inset from left/right canvas edges (default: 16) */
  sideMargin?: number;
  /** Horizontal stub length leaving the pill's inner edge before angling (default: 26) */
  elbowStubLength?: number;
}

/**
 * Deterministic vertical spacing relaxation keeping pills sorted in ascending
 * anchor-Y order with a guaranteed minimum vertical gap and safe clamping.
 */
function relaxRailCenters(
  items: Array<{ targetY: number; y: number }>,
  minCenterY: number,
  maxCenterY: number,
  minCenterStep: number
): void {
  if (items.length === 0) return;

  // Forward pass: clamp to top bound and push overlapping pills downward
  for (let i = 0; i < items.length; i++) {
    items[i].y = Math.max(minCenterY, Math.min(maxCenterY, items[i].targetY));
    if (i > 0) {
      const minAllowed = items[i - 1].y + minCenterStep;
      if (items[i].y < minAllowed) {
        items[i].y = minAllowed;
      }
    }
  }

  // Backward pass: pull stack up if the bottom pill exceeded maxCenterY
  const last = items[items.length - 1];
  if (last.y > maxCenterY) {
    last.y = maxCenterY;
    for (let i = items.length - 2; i >= 0; i--) {
      const maxAllowed = items[i + 1].y - minCenterStep;
      if (items[i].y > maxAllowed) {
        items[i].y = maxAllowed;
      }
    }
  }

  // Final guard when a rail holds more pills than fit comfortably in vertical span
  if (items[0].y < minCenterY) {
    const span = Math.max(0, maxCenterY - minCenterY);
    const step = items.length > 1 ? span / (items.length - 1) : 0;
    for (let i = 0; i < items.length; i++) {
      items[i].y = minCenterY + i * step;
    }
  }
}

/**
 * Splits active slots strictly across Left (`anchorX < centerX`) and Right
 * (`anchorX >= centerX`) vertical rails pinned `16px` inside the canvas edges,
 * sorts ascending by `anchorY`, relaxes vertically with >= 12px gap, and computes
 * clean two-segment elbow leader paths.
 */
export function computeBlueprintCalloutLayout(
  anchors: readonly ProjectedBlueprintAnchor[],
  bounds: BlueprintLayoutBounds
): BlueprintCalloutLayoutNode[] {
  const visible = anchors.filter(
    (a) => a.visible && Number.isFinite(a.anchorX) && Number.isFinite(a.anchorY)
  );
  if (visible.length === 0 || bounds.width < 220 || bounds.height < 180) {
    return [];
  }

  const cardWidth = bounds.cardWidth ?? (bounds.width < 760 ? 168 : 196);
  const cardHeight = bounds.cardHeight ?? 48;
  const sideMargin = bounds.sideMargin ?? 16;
  const minVerticalGap = bounds.minVerticalGap ?? 12;
  const topSafe = bounds.topSafeMargin ?? 84;
  const bottomSafe = bounds.bottomSafeMargin ?? 118;
  const stubLength = bounds.elbowStubLength ?? 26;

  const centerX = bounds.width * 0.5;

  // Deterministic Left / Right rail partition strictly by viewport centerX
  const leftAnchors: ProjectedBlueprintAnchor[] = [];
  const rightAnchors: ProjectedBlueprintAnchor[] = [];

  for (const a of visible) {
    if (a.anchorX < centerX) {
      leftAnchors.push(a);
    } else {
      rightAnchors.push(a);
    }
  }

  // Sort each rail ascending by projected screen Y (tie-break by slotId for determinism)
  leftAnchors.sort((a, b) => a.anchorY - b.anchorY || a.slotId.localeCompare(b.slotId));
  rightAnchors.sort((a, b) => a.anchorY - b.anchorY || a.slotId.localeCompare(b.slotId));

  const minCenterY = topSafe + cardHeight * 0.5;
  const maxCenterY = Math.max(minCenterY + 8, bounds.height - bottomSafe - cardHeight * 0.5);
  const minCenterStep = cardHeight + minVerticalGap;

  const leftSlots = leftAnchors.map((a) => ({ anchor: a, targetY: a.anchorY, y: a.anchorY }));
  const rightSlots = rightAnchors.map((a) => ({ anchor: a, targetY: a.anchorY, y: a.anchorY }));

  relaxRailCenters(leftSlots, minCenterY, maxCenterY, minCenterStep);
  relaxRailCenters(rightSlots, minCenterY, maxCenterY, minCenterStep);

  const result: BlueprintCalloutLayoutNode[] = [];
  const leftCardX = sideMargin;
  const rightCardX = Math.max(leftCardX + cardWidth + 32, bounds.width - sideMargin - cardWidth);
  const minStub = 12;

  for (const entry of leftSlots) {
    const connectX = leftCardX + cardWidth;
    const connectY = entry.y;
    // Horizontal segment exits pill inner edge toward the model, stopping before the anchor
    const maxSafeElbowX = Math.max(connectX + minStub, entry.anchor.anchorX - 16);
    const elbowX = Math.min(connectX + stubLength, maxSafeElbowX);

    result.push({
      slotId: entry.anchor.slotId,
      side: 'left',
      anchorX: entry.anchor.anchorX,
      anchorY: entry.anchor.anchorY,
      cardX: leftCardX,
      cardY: entry.y - cardHeight * 0.5,
      cardWidth,
      cardHeight,
      elbowX,
      elbowY: connectY,
      connectX,
      connectY,
    });
  }

  for (const entry of rightSlots) {
    const connectX = rightCardX;
    const connectY = entry.y;
    // Horizontal segment exits pill inner edge toward the model, stopping before the anchor
    const minSafeElbowX = Math.min(connectX - minStub, entry.anchor.anchorX + 16);
    const elbowX = Math.max(connectX - stubLength, minSafeElbowX);

    result.push({
      slotId: entry.anchor.slotId,
      side: 'right',
      anchorX: entry.anchor.anchorX,
      anchorY: entry.anchor.anchorY,
      cardX: rightCardX,
      cardY: entry.y - cardHeight * 0.5,
      cardWidth,
      cardHeight,
      elbowX,
      elbowY: connectY,
      connectX,
      connectY,
    });
  }

  return result;
}
