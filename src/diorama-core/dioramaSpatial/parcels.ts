import { getLotDimensions } from './dioramaLayouts/catalog';
import { getWorldSetting, WorldSettingId } from './dioramaLayouts/worldSettings';
import { getWeekdayForDay, WeekdayProfile } from '../dioramaSim/weeklyRhythm';
import { GridRect, PlacedLot } from './types';

export const PARCEL_SIZE = 16;
export const PARCEL_CLEAR_DAYS = 7;
export const STARTER_ROOM_COUNT = 4;
export const ROOM_SCALE_STEP_COST = 150;
export const WEALTH_ADDON_RATE = 0.12;
export const WEALTH_ADDON_CAP = 400;

export type ParcelStatus = 'unowned' | 'clearing_7d' | 'owned_buildable';

export interface ParcelState {
  id: string;
  label: string;
  /** Logical neighborhood slot tag (e.g. 'Starter', 'Lot 2', 'Lot 3') */
  deedCode: string;
  /** World tile bounds (inclusive min, exclusive max: [x, x+width) x [y, y+height)) */
  x: number;
  y: number;
  width: number;
  height: number;
  status: ParcelStatus;
  /** Day purchased when clearing_7d (null otherwise) */
  purchasedDay: number | null;
  /** Day deed clears and becomes buildable (purchasedDay + 7) */
  clearDay: number | null;
  /** True only for the Day 1 starter campus parcel */
  isStarter?: boolean;
  /** True for parcels bordering the front sidewalk */
  streetFront?: boolean;
}

export interface ParcelAppraisal {
  parcelId: string;
  label: string;
  deedCode: string;
  settingId: WorldSettingId;
  baseCost: number;
  extraRoomCount: number;
  roomScaleCost: number;
  wealthAddon: number;
  loungeMultiplier: number;
  adjacentLoungeType: string | null;
  dayMultiplier: number;
  weekday: WeekdayProfile;
  rawSubtotal: number;
  totalCost: number;
  completionDay: number;
  completionWeekday: WeekdayProfile;
  eligible: boolean;
  eligibilityReason: string | null;
}

export interface ClearingParcelTimer {
  id: string;
  label: string;
  deedCode: string;
  clearDay: number;
  daysElapsed: number;
  daysRemaining: number;
}

export interface ParcelAdvanceResult {
  nextParcels: ParcelState[];
  clearedParcels: ParcelState[];
  activeClearing: ClearingParcelTimer[];
}

const LOUNGE_PROXIMITY_ARCHETYPES: Record<string, { mult: number; label: string }> = {
  hearth_lounge: { mult: 1.2, label: 'Hearth Lounge' },
  glasshouse: { mult: 1.25, label: 'Glasshouse' },
  stone_patio: { mult: 1.15, label: 'Stone Patio' },
};

/**
 * Bounded 3×3 neighborhood parcel grid (16×16 tiles per parcel = 48×48 logical world):
 * - Bottom-left street-front starter pair [0, 2] and [1, 2] (x: 0..32, y: 32..48) are owned on Day 1.
 * - Remaining 7 parcels are unowned expansion deeds unlocking via orthogonal adjacency.
 * - Row 2 (y: 32..48) borders the South front street & decorative 6-tile outer skirt.
 */
export function createInitialParcels(): ParcelState[] {
  const labels: Record<string, { label: string; deedCode: string }> = {
    '0,0': { label: 'North-West Corner Lot', deedCode: 'Lot A1' },
    '1,0': { label: 'North Mid Lot', deedCode: 'Lot B1' },
    '2,0': { label: 'North-East Corner Lot', deedCode: 'Lot C1' },
    '0,1': { label: 'Mid-West Lot', deedCode: 'Lot A2' },
    '1,1': { label: 'Central Courtyard Lot', deedCode: 'Lot B2' },
    '2,1': { label: 'Mid-East Lot', deedCode: 'Lot C2' },
    '0,2': { label: 'Starter West Lot', deedCode: 'Starter W' },
    '1,2': { label: 'Starter East Lot', deedCode: 'Starter E' },
    '2,2': { label: 'South-East Corner Lot', deedCode: 'Lot C3' },
  };

  const out: ParcelState[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const key = `${col},${row}`;
      const meta = labels[key];
      const isStarter = row === 2 && (col === 0 || col === 1);
      out.push({
        id: `parcel-${col}-${row}`,
        label: meta.label,
        deedCode: meta.deedCode,
        x: col * PARCEL_SIZE,
        y: row * PARCEL_SIZE,
        width: PARCEL_SIZE,
        height: PARCEL_SIZE,
        status: isStarter ? 'owned_buildable' : 'unowned',
        purchasedDay: null,
        clearDay: null,
        isStarter,
        streetFront: row === 2,
      });
    }
  }
  return out;
}

export function cloneParcels(parcels: readonly ParcelState[]): ParcelState[] {
  return parcels.map((p) => ({ ...p }));
}

export const PLAYABLE_GRID_MAX_Y = PARCEL_SIZE * 3;

export function isPublicStreetZone(y: number): boolean {
  return y >= PLAYABLE_GRID_MAX_Y;
}

/**
 * Checks whether two axis-aligned rectangles share a positive-length orthogonal edge
 * (diagonal corner kisses do NOT count as orthogonal adjacency).
 */
export function areRectsOrthogonallyAdjacent(a: GridRect, b: GridRect): boolean {
  const shareVerticalEdge =
    (Math.abs(a.x + a.width - b.x) < 1e-6 || Math.abs(b.x + b.width - a.x) < 1e-6) &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0;

  const shareHorizontalEdge =
    (Math.abs(a.y + a.height - b.y) < 1e-6 || Math.abs(b.y + b.height - a.y) < 1e-6) &&
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0;

  return shareVerticalEdge || shareHorizontalEdge;
}

/**
 * Returns true when an unowned parcel orthogonally borders at least one owned_buildable
 * parcel and does not intrude into the public front street/sidewalk band.
 */
export function isParcelEligibleForPurchase(
  parcel: ParcelState,
  allParcels: readonly ParcelState[]
): { eligible: boolean; reason: string | null } {
  if (parcel.status === 'owned_buildable') {
    return { eligible: false, reason: 'Already owned & buildable' };
  }
  if (parcel.status === 'clearing_7d') {
    return { eligible: false, reason: 'Deed & site clearing in progress' };
  }
  if (parcel.y + parcel.height > PLAYABLE_GRID_MAX_Y) {
    return { eligible: false, reason: 'Public street & sidewalk cannot be purchased' };
  }
  const bordersOwned = allParcels.some(
    (other) =>
      other.id !== parcel.id &&
      other.status === 'owned_buildable' &&
      areRectsOrthogonallyAdjacent(parcel, other)
  );
  if (!bordersOwned) {
    return {
      eligible: false,
      reason: 'Expand an adjacent parcel first',
    };
  }
  return { eligible: true, reason: null };
}

/**
 * Checks whether a parcel directly borders any high-appeal lounge room
 * (Hearth Lounge, Glasshouse, or Stone Patio) for the 1.15x–1.25x adjacency multiplier.
 */
function findAdjacentLoungePremium(
  parcel: ParcelState,
  lots: readonly PlacedLot[]
): { mult: number; label: string | null } {
  let bestMult = 1.0;
  let bestLabel: string | null = null;

  for (const lot of lots) {
    const info = LOUNGE_PROXIMITY_ARCHETYPES[lot.archetypeId];
    if (!info) continue;
    const dims = getLotDimensions(lot.archetypeId, lot.rotation, lot.spanLength);
    const lotRect: GridRect = {
      x: lot.x,
      y: lot.y,
      width: dims.width,
      height: dims.height,
    };

    // Allow <= 2 tiles distance so shared outer wall margins (1 tile) still count as bordering
    const dx = Math.max(0, Math.max(parcel.x - (lotRect.x + lotRect.width), lotRect.x - (parcel.x + parcel.width)));
    const dy = Math.max(0, Math.max(parcel.y - (lotRect.y + lotRect.height), lotRect.y - (parcel.y + parcel.height)));

    const orthClose = (dx <= 1 && dy === 0) || (dy <= 1 && dx === 0);
    if (orthClose && info.mult > bestMult) {
      bestMult = info.mult;
      bestLabel = info.label;
    }
  }

  return { mult: bestMult, label: bestLabel };
}

export function roundToNearest50(value: number): number {
  return Math.max(50, Math.round(value / 50) * 50);
}

/**
 * Transparent dynamic land appraisal formula:
 * Cost = round50((Base + ExtraRooms * 150 + min(floor(coins * 0.12), 400)) * M_lounge * M_day)
 */
export function appraiseParcel(
  parcel: ParcelState,
  params: {
    settingId: WorldSettingId;
    lots: readonly PlacedLot[];
    allParcels: readonly ParcelState[];
    coins: number;
    day: number;
  }
): ParcelAppraisal {
  const setting = getWorldSetting(params.settingId);
  const baseCost = setting.baseParcelCost;

  const nonConnectorRooms = params.lots.filter((l) => l.archetypeId !== 'connector').length;
  const extraRoomCount = Math.max(0, nonConnectorRooms - STARTER_ROOM_COUNT);
  const roomScaleCost = extraRoomCount * ROOM_SCALE_STEP_COST;

  const safeCoins = Math.max(0, Math.floor(params.coins));
  const wealthAddon = Math.min(Math.floor(safeCoins * WEALTH_ADDON_RATE), WEALTH_ADDON_CAP);

  const lounge = findAdjacentLoungePremium(parcel, params.lots);
  const weekday = getWeekdayForDay(params.day);
  const completionDay = params.day + PARCEL_CLEAR_DAYS;
  const completionWeekday = getWeekdayForDay(completionDay);

  const rawSubtotal =
    (baseCost + roomScaleCost + wealthAddon) * lounge.mult * weekday.marketMultiplier;
  const totalCost = roundToNearest50(rawSubtotal);
  const { eligible, reason } = isParcelEligibleForPurchase(parcel, params.allParcels);

  return {
    parcelId: parcel.id,
    label: parcel.label,
    deedCode: parcel.deedCode,
    settingId: params.settingId,
    baseCost,
    extraRoomCount,
    roomScaleCost,
    wealthAddon,
    loungeMultiplier: lounge.mult,
    adjacentLoungeType: lounge.label,
    dayMultiplier: weekday.marketMultiplier,
    weekday,
    rawSubtotal,
    totalCost,
    completionDay,
    completionWeekday,
    eligible,
    eligibilityReason: reason,
  };
}

/**
 * Returns true if every whole tile inside `rect` lies inside an `owned_buildable` parcel.
 * Used as the single-source-of-truth gate for Renovation Mode placement & moves.
 */
export function checkRectBuildableOnParcels(
  rect: GridRect,
  parcels: readonly ParcelState[] | undefined,
  currentDay = 1
): { allowed: boolean; reason: string | null; blockingParcel: ParcelState | null } {
  if (!parcels || parcels.length === 0) {
    return { allowed: true, reason: null, blockingParcel: null };
  }

  const x0 = Math.floor(rect.x);
  const y0 = Math.floor(rect.y);
  const x1 = Math.ceil(rect.x + rect.width);
  const y1 = Math.ceil(rect.y + rect.height);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      let owned = false;
      let matching: ParcelState | null = null;
      for (const p of parcels) {
        if (x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + p.height) {
          matching = p;
          if (p.status === 'owned_buildable') {
            owned = true;
          }
          break;
        }
      }
      if (!owned) {
        if (matching && matching.status === 'clearing_7d') {
          const left = Math.max(1, (matching.clearDay ?? currentDay + 1) - currentDay);
          return {
            allowed: false,
            reason: `${matching.deedCode} clearing (${left}d left)`,
            blockingParcel: matching,
          };
        }
        if (matching) {
          return {
            allowed: false,
            reason: `Purchase ${matching.deedCode} first`,
            blockingParcel: matching,
          };
        }
        return {
          allowed: false,
          reason: 'Outside owned parcels',
          blockingParcel: null,
        };
      }
    }
  }

  return { allowed: true, reason: null, blockingParcel: null };
}

/**
 * Transitions an eligible parcel to `clearing_7d` and deducts coins immediately.
 */
export function purchaseParcelOnState(params: {
  parcels: readonly ParcelState[];
  parcelId: string;
  settingId: WorldSettingId;
  lots: readonly PlacedLot[];
  coins: number;
  day: number;
}): {
  ok: boolean;
  reason: string;
  nextParcels: ParcelState[];
  nextCoins: number;
  appraisal: ParcelAppraisal | null;
  purchasedParcel: ParcelState | null;
} {
  const target = params.parcels.find((p) => p.id === params.parcelId);
  if (!target) {
    return {
      ok: false,
      reason: 'Parcel not found',
      nextParcels: cloneParcels(params.parcels),
      nextCoins: params.coins,
      appraisal: null,
      purchasedParcel: null,
    };
  }

  const appraisal = appraiseParcel(target, {
    settingId: params.settingId,
    lots: params.lots,
    allParcels: params.parcels,
    coins: params.coins,
    day: params.day,
  });

  if (!appraisal.eligible) {
    return {
      ok: false,
      reason: appraisal.eligibilityReason ?? 'Parcel unavailable',
      nextParcels: cloneParcels(params.parcels),
      nextCoins: params.coins,
      appraisal,
      purchasedParcel: null,
    };
  }

  if (params.coins < appraisal.totalCost) {
    return {
      ok: false,
      reason: `Need ${appraisal.totalCost}c (${Math.round(appraisal.totalCost - params.coins)}c short)`,
      nextParcels: cloneParcels(params.parcels),
      nextCoins: params.coins,
      appraisal,
      purchasedParcel: null,
    };
  }

  const nextParcels = params.parcels.map((p) =>
    p.id === target.id
      ? {
          ...p,
          status: 'clearing_7d' as const,
          purchasedDay: params.day,
          clearDay: params.day + PARCEL_CLEAR_DAYS,
        }
      : { ...p }
  );
  const purchasedParcel = nextParcels.find((p) => p.id === target.id) ?? null;

  return {
    ok: true,
    reason: `Purchased ${target.deedCode} — clearing completes Day ${params.day + PARCEL_CLEAR_DAYS} (${appraisal.completionWeekday.shortLabel})`,
    nextParcels,
    nextCoins: Math.max(0, Math.round(params.coins - appraisal.totalCost)),
    appraisal,
    purchasedParcel,
  };
}

/**
 * Computes active clearing progress timers for a given day (pure, no mutation).
 */
export function getActiveClearingTimers(
  parcels: readonly ParcelState[],
  currentDay: number
): ClearingParcelTimer[] {
  const timers: ClearingParcelTimer[] = [];
  for (const p of parcels) {
    if (p.status !== 'clearing_7d' || p.clearDay === null) continue;
    const daysRemaining = Math.max(0, p.clearDay - currentDay);
    const daysElapsed = Math.max(0, Math.min(PARCEL_CLEAR_DAYS, PARCEL_CLEAR_DAYS - daysRemaining));
    timers.push({
      id: p.id,
      label: p.label,
      deedCode: p.deedCode,
      clearDay: p.clearDay,
      daysElapsed,
      daysRemaining,
    });
  }
  return timers;
}

/**
 * Overnight Moon-to-Dawn deed clearance rollover:
 * Any parcel with `status === 'clearing_7d'` and `nextDay >= clearDay` flips to `owned_buildable`.
 * Never mutates existing rooms or ReservationLedger.
 */
export function advanceParcelTimers(
  parcels: readonly ParcelState[],
  nextDay: number
): ParcelAdvanceResult {
  const clearedParcels: ParcelState[] = [];
  const nextParcels = parcels.map((p) => {
    if (p.status === 'clearing_7d' && p.clearDay !== null && nextDay >= p.clearDay) {
      const updated: ParcelState = {
        ...p,
        status: 'owned_buildable',
        purchasedDay: p.purchasedDay,
        clearDay: p.clearDay,
      };
      clearedParcels.push(updated);
      return updated;
    }
    return { ...p };
  });

  return {
    nextParcels,
    clearedParcels,
    activeClearing: getActiveClearingTimers(nextParcels, nextDay),
  };
}

/**
 * Hit-tests a world coordinate against surrounding (non-starter) parcels.
 * Returns null if clicking the public street or empty space outside the parcel grid.
 */
export function hitTestExpansionParcelAtWorld(
  wx: number,
  wy: number,
  parcels: readonly ParcelState[] | undefined
): ParcelState | null {
  if (!parcels || isPublicStreetZone(wy)) return null;
  for (const p of parcels) {
    if (p.isStarter) continue;
    if (wx >= p.x && wx < p.x + p.width && wy >= p.y && wy < p.y + p.height) {
      return p;
    }
  }
  return null;
}

/**
 * Deterministic lightweight signature string used to invalidate static background/floor bakes
 * ONLY when a parcel's ownership/clearing state changes.
 */
export function getParcelCacheSignature(parcels: readonly ParcelState[] | undefined): string {
  if (!parcels || parcels.length === 0) return 'default';
  let sig = '';
  for (let i = 0; i < parcels.length; i++) {
    const p = parcels[i];
    const code = p.status === 'owned_buildable' ? 'O' : p.status === 'clearing_7d' ? 'C' : 'U';
    sig += `${p.id}:${code}:${p.clearDay ?? 0}|`;
  }
  return sig;
}
