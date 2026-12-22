// ---------------------------------------------------------------------------
// Hearth & Roast — Continuous Time-of-Day Clock & Utility AI Pacing Curves
// ---------------------------------------------------------------------------
// Single source of truth for:
//   - 8-minute active café day (06:00 Dawn -> 22:00 Night, timeNormalized: 0..1)
//   - Six progressive phases (Dawn, Morning, Midday, Afternoon, Dusk, Night)
//   - Two-Stage Night Buffer (late_service -> closing_tidy -> wrap_up)
//   - Smoothly interpolated Utility AI demand, spawn cadence, and dwell curves
// Strictly pure & deterministic: driven solely by elapsed `dt` inside SmartSim.
// ---------------------------------------------------------------------------

export type DayPhaseId = 'dawn' | 'morning' | 'midday' | 'afternoon' | 'dusk' | 'night';

export type NightStage = 'active' | 'late_service' | 'closing_tidy' | 'wrap_up';

/** Full active café day from 06:00 (0.0) to 22:00 (1.0) = 8 real minutes at 1× */
export const ACTIVE_DAY_DURATION_SEC = 480;

/** Active daytime covers 16 in-game hours (06:00 -> 22:00 = 960 minutes) */
export const DAY_START_HOUR = 6;
export const ACTIVE_DAY_HOURS = 16;
export const ACTIVE_DAY_MINUTES = ACTIVE_DAY_HOURS * 60; // 960

/** Relaxed clock multiplier once entering Late Night Service (22:00+) */
export const NIGHT_BUFFER_CLOCK_RATE = 0.22;
export const MAX_NIGHT_BUFFER_MINUTES = 115; // Caps clock display at 23:55

export interface DayPhasePresetAnchor {
  id: DayPhaseId;
  label: string;
  shortLabel: string;
  timeNormalized: number;
  clockLabel: string;
}

export const DAY_PHASE_PRESETS: readonly DayPhasePresetAnchor[] = [
  { id: 'dawn', label: 'Dawn', shortLabel: 'Dawn', timeNormalized: 0.0125, clockLabel: '06:12' },
  { id: 'morning', label: 'Morning', shortLabel: 'Morn', timeNormalized: 0.19, clockLabel: '09:02' },
  { id: 'midday', label: 'Midday', shortLabel: 'Noon', timeNormalized: 0.375, clockLabel: '12:00' },
  { id: 'afternoon', label: 'Afternoon', shortLabel: 'Arvo', timeNormalized: 0.671875, clockLabel: '16:45' },
  { id: 'dusk', label: 'Dusk', shortLabel: 'Dusk', timeNormalized: 0.825, clockLabel: '19:12' },
  { id: 'night', label: 'Night', shortLabel: 'Night', timeNormalized: 1.0, clockLabel: '22:15' },
] as const;

export type AtmosphereMoodPresetId = 'dawn' | 'midday' | 'golden' | 'night' | 'closing';

export interface AtmosphereMoodPresetAnchor {
  id: AtmosphereMoodPresetId;
  label: string;
  shortLabel: string;
  clockLabel: string;
  timeNormalized: number;
  nightStage: NightStage;
  nightBufferMinutes: number;
}

/**
 * Synchronized 5-Phase Time-of-Day Mood Rig presets:
 * Dawn (06:12) -> Midday (12:00) -> Golden Hour (16:45) -> Night (22:15) -> Closing (22:45)
 */
export const ATMOSPHERE_5PHASE_PRESETS: readonly AtmosphereMoodPresetAnchor[] = [
  {
    id: 'dawn',
    label: 'Dawn',
    shortLabel: 'Dawn',
    clockLabel: '06:12',
    timeNormalized: 0.0125,
    nightStage: 'active',
    nightBufferMinutes: 0,
  },
  {
    id: 'midday',
    label: 'Midday',
    shortLabel: 'Midday',
    clockLabel: '12:00',
    timeNormalized: 0.375,
    nightStage: 'active',
    nightBufferMinutes: 0,
  },
  {
    id: 'golden',
    label: 'Golden Hour',
    shortLabel: 'Golden',
    clockLabel: '16:45',
    timeNormalized: 0.671875,
    nightStage: 'active',
    nightBufferMinutes: 0,
  },
  {
    id: 'night',
    label: 'Night',
    shortLabel: 'Night',
    clockLabel: '22:15',
    timeNormalized: 1.0,
    nightStage: 'late_service',
    nightBufferMinutes: 15,
  },
  {
    id: 'closing',
    label: 'Closing',
    shortLabel: 'Closing',
    clockLabel: '22:45',
    timeNormalized: 1.0,
    nightStage: 'closing_tidy',
    nightBufferMinutes: 45,
  },
] as const;

export function resolveAtmosphereMoodPreset(
  timeNormalized: number,
  nightStage: NightStage = 'active'
): AtmosphereMoodPresetId {
  if (nightStage === 'closing_tidy' || nightStage === 'wrap_up') return 'closing';
  if (nightStage === 'late_service') return 'night';
  const t = clampTimeNormalized(timeNormalized);
  if (t < 0.19) return 'dawn';
  if (t < 0.52) return 'midday';
  if (t < 0.84) return 'golden';
  return 'night';
}

export interface PhasePacingCurves {
  phase: DayPhaseId;
  /** Target delay in sim seconds between recycled patron arrivals */
  spawnDelaySec: number;
  /** Target concurrent patrons inside café (capped by maxPatrons) */
  targetActivePatrons: number;
  /** Share of orders pulling toward Cold Brew Keg (0..1) */
  coldBrewBias: number;
  /** Multiplier on lounge_seat sit_and_sip duration (0.72..1.80) */
  sitDwellMultiplier: number;
  /** Extra Utility AI bonus for lounge seating over quick exit */
  seatPreferenceBonus: number;
  /** Probability a served Dawn/Morning commuter grabs-and-goes directly without sitting */
  grabAndGoChance: number;
  /** Multiplier on patience decay (calmer in afternoon/evening) */
  patienceDrainMultiplier: number;
  /** Utility bonus for B1 proactive bean restocking */
  restockUrgencyBonus: number;
  /** True during calm late-night decaf service */
  isDecafMode: boolean;
}

interface CurveKeyframe {
  t: number;
  spawnDelaySec: number;
  targetActivePatrons: number;
  coldBrewBias: number;
  sitDwellMultiplier: number;
  seatPreferenceBonus: number;
  grabAndGoChance: number;
  patienceDrainMultiplier: number;
  restockUrgencyBonus: number;
}

const CURVE_KEYFRAMES: readonly CurveKeyframe[] = [
  // 06:00 Dawn — Sparse brisk commuters, high espresso bias, B1 morning readiness
  {
    t: 0.0,
    spawnDelaySec: 4.5,
    targetActivePatrons: 4,
    coldBrewBias: 0.12,
    sitDwellMultiplier: 0.72,
    seatPreferenceBonus: -4,
    grabAndGoChance: 0.38,
    patienceDrainMultiplier: 0.95,
    restockUrgencyBonus: 12,
  },
  // 09:00 Morning — Peak espresso & pastry rush, brisk throughput
  {
    t: 0.1875,
    spawnDelaySec: 1.9,
    targetActivePatrons: 8,
    coldBrewBias: 0.22,
    sitDwellMultiplier: 0.92,
    seatPreferenceBonus: 0,
    grabAndGoChance: 0.14,
    patienceDrainMultiplier: 1.05,
    restockUrgencyBonus: 6,
  },
  // 12:00 Midday — Peak arrival wave, 55% cold brew demand
  {
    t: 0.375,
    spawnDelaySec: 1.5,
    targetActivePatrons: 12,
    coldBrewBias: 0.56,
    sitDwellMultiplier: 1.05,
    seatPreferenceBonus: 2,
    grabAndGoChance: 0.1,
    patienceDrainMultiplier: 1.05,
    restockUrgencyBonus: 2,
  },
  // 16:00 Afternoon — Golden hour linger (1.8× lounge dwell)
  {
    t: 0.625,
    spawnDelaySec: 2.6,
    targetActivePatrons: 10,
    coldBrewBias: 0.42,
    sitDwellMultiplier: 1.8,
    seatPreferenceBonus: 12,
    grabAndGoChance: 0.02,
    patienceDrainMultiplier: 0.78,
    restockUrgencyBonus: 0,
  },
  // 19:00 Dusk — Warm social waves, higher patience
  {
    t: 0.8125,
    spawnDelaySec: 2.1,
    targetActivePatrons: 14,
    coldBrewBias: 0.34,
    sitDwellMultiplier: 1.5,
    seatPreferenceBonus: 9,
    grabAndGoChance: 0.04,
    patienceDrainMultiplier: 0.7,
    restockUrgencyBonus: 2,
  },
  // 22:00 Night — Laid-back decaf regulars, calm headcount
  {
    t: 1.0,
    spawnDelaySec: 5.2,
    targetActivePatrons: 6,
    coldBrewBias: 0.18,
    sitDwellMultiplier: 1.65,
    seatPreferenceBonus: 10,
    grabAndGoChance: 0.0,
    patienceDrainMultiplier: 0.55,
    restockUrgencyBonus: 6,
  },
];

function lerp(a: number, b: number, f: number): number {
  return a + (b - a) * f;
}

export function clampTimeNormalized(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(1, t));
}

export function resolveDayPhase(
  timeNormalized: number,
  nightStage: NightStage = 'active'
): DayPhaseId {
  if (nightStage !== 'active') return 'night';
  const t = clampTimeNormalized(timeNormalized);
  if (t < 0.125) return 'dawn'; // 06:00 – 07:59
  if (t < 0.3125) return 'morning'; // 08:00 – 10:59
  if (t < 0.5) return 'midday'; // 11:00 – 13:59
  if (t < 0.75) return 'afternoon'; // 14:00 – 17:59
  if (t < 0.9375) return 'dusk'; // 18:00 – 20:59
  return 'night'; // 21:00 – 22:00+
}

export function getDayPhaseLabel(phase: DayPhaseId, nightStage: NightStage = 'active'): string {
  if (nightStage === 'closing_tidy') return 'Closing & Tidy';
  if (nightStage === 'wrap_up') return 'Wrapping Up';
  switch (phase) {
    case 'dawn':
      return 'Dawn';
    case 'morning':
      return 'Morning';
    case 'midday':
      return 'Midday';
    case 'afternoon':
      return 'Afternoon';
    case 'dusk':
      return 'Dusk';
    case 'night':
      return 'Night';
  }
}

export function getDayPhaseSubtitle(phase: DayPhaseId, nightStage: NightStage = 'active'): string {
  if (nightStage === 'closing_tidy') return 'Doors Closed · Staff Tidying & Stocking';
  if (nightStage === 'wrap_up') return 'Preparing for Tomorrow';
  if (nightStage === 'late_service') return 'Late Service · Quiet Decaf & Cozy Linger';
  switch (phase) {
    case 'dawn':
      return 'Café Opening · Prep & Early Commuters';
    case 'morning':
      return 'Morning Rush · Fresh Espresso Service';
    case 'midday':
      return 'Peak Service · Coffee & Cold Brew Rush';
    case 'afternoon':
      return 'Golden Hour · Lounge Linger & Slow Pours';
    case 'dusk':
      return 'Evening Glow · Lanterns & Social Waves';
    case 'night':
      return 'Late Service · Quiet Decaf & Cozy Linger';
  }
}

/**
 * Formats `(timeNormalized, nightBufferMinutes)` into 24h `HH:MM` clock display (06:00 → 23:55).
 */
export function formatClockHHMM(timeNormalized: number, nightBufferMinutes = 0): string {
  const t = clampTimeNormalized(timeNormalized);
  const baseMinutes = Math.floor(t * ACTIVE_DAY_MINUTES);
  const extraMinutes = t >= 1 ? Math.floor(Math.max(0, Math.min(MAX_NIGHT_BUFFER_MINUTES, nightBufferMinutes))) : 0;
  const totalMinutes = DAY_START_HOUR * 60 + baseMinutes + extraMinutes;
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Evaluates smoothly interpolated Utility AI & pacing curves for any point in the day.
 * Zero hard jumps at phase boundaries; strictly pure & allocation-light.
 */
export function evaluatePhasePacingCurves(
  timeNormalized: number,
  nightStage: NightStage
): PhasePacingCurves {
  const t = clampTimeNormalized(timeNormalized);
  const phase = resolveDayPhase(t, nightStage);

  let lo = CURVE_KEYFRAMES[0];
  let hi = CURVE_KEYFRAMES[CURVE_KEYFRAMES.length - 1];
  for (let i = 0; i < CURVE_KEYFRAMES.length - 1; i++) {
    if (t >= CURVE_KEYFRAMES[i].t && t <= CURVE_KEYFRAMES[i + 1].t) {
      lo = CURVE_KEYFRAMES[i];
      hi = CURVE_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(1e-5, hi.t - lo.t);
  const f = Math.max(0, Math.min(1, (t - lo.t) / span));
  // Smoothstep easing for organic phase transitions
  const s = f * f * (3 - 2 * f);

  const isClosing = nightStage === 'closing_tidy' || nightStage === 'wrap_up';
  const isLateNight = nightStage === 'late_service';

  return {
    phase,
    spawnDelaySec: isClosing ? 9999 : isLateNight ? 8.0 : lerp(lo.spawnDelaySec, hi.spawnDelaySec, s),
    targetActivePatrons: isClosing
      ? 0
      : isLateNight
        ? 2
        : Math.max(1, Math.round(lerp(lo.targetActivePatrons, hi.targetActivePatrons, s))),
    coldBrewBias: isLateNight ? 0.16 : lerp(lo.coldBrewBias, hi.coldBrewBias, s),
    sitDwellMultiplier: isClosing
      ? 0.55
      : isLateNight
        ? 1.55
        : lerp(lo.sitDwellMultiplier, hi.sitDwellMultiplier, s),
    seatPreferenceBonus: isClosing
      ? -25
      : lerp(lo.seatPreferenceBonus, hi.seatPreferenceBonus, s),
    grabAndGoChance: isClosing ? 0 : lerp(lo.grabAndGoChance, hi.grabAndGoChance, s),
    patienceDrainMultiplier: lerp(lo.patienceDrainMultiplier, hi.patienceDrainMultiplier, s),
    restockUrgencyBonus: isClosing ? 20 : lerp(lo.restockUrgencyBonus, hi.restockUrgencyBonus, s),
    isDecafMode: isLateNight || t >= 0.94,
  };
}
