import { WORLD_SETTINGS, WorldSettingId } from '../dioramaSpatial/dioramaLayouts/worldSettings';
import type { PhasePacingCurves } from './timeOfDay';

export type WeekdayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface WeekdayProfile {
  id: WeekdayId;
  index: number; // 0 = Mon .. 6 = Sun
  shortLabel: string;
  fullLabel: string;
  /** Land appraisal market multiplier (M_day) */
  marketMultiplier: number;
  /** Tag shown on appraisal card for market rhythm */
  marketNote: string;
  /** Patron traffic tempo multiplier */
  trafficMultiplier: number;
  /** Cold brew demand bias shift */
  coldBrewBiasShift: number;
  /** Seated linger duration multiplier */
  sitDwellMultiplier: number;
  /** Patience drain multiplier (lower on chill weekends) */
  patienceDrainMultiplier: number;
  /** Compact gameplay hint for clock/summary UI */
  rhythmLabel: string;
}

export const WEEKDAYS: readonly WeekdayProfile[] = [
  {
    id: 'mon',
    index: 0,
    shortLabel: 'Mon',
    fullLabel: 'Monday',
    marketMultiplier: 0.9,
    marketNote: 'Early-week lull',
    trafficMultiplier: 1.0,
    coldBrewBiasShift: -0.04,
    sitDwellMultiplier: 0.88,
    patienceDrainMultiplier: 1.04,
    rhythmLabel: 'Brisk morning commuters',
  },
  {
    id: 'tue',
    index: 1,
    shortLabel: 'Tue',
    fullLabel: 'Tuesday',
    marketMultiplier: 0.85,
    marketNote: 'Market dip · Best value',
    trafficMultiplier: 0.9,
    coldBrewBiasShift: 0.0,
    sitDwellMultiplier: 0.96,
    patienceDrainMultiplier: 0.95,
    rhythmLabel: 'Quietest day · Low land prices',
  },
  {
    id: 'wed',
    index: 2,
    shortLabel: 'Wed',
    fullLabel: 'Wednesday',
    marketMultiplier: 0.95,
    marketNote: 'Balanced market',
    trafficMultiplier: 1.0,
    coldBrewBiasShift: 0.04,
    sitDwellMultiplier: 1.0,
    patienceDrainMultiplier: 1.0,
    rhythmLabel: 'Balanced midday brew & kegs',
  },
  {
    id: 'thu',
    index: 3,
    shortLabel: 'Thu',
    fullLabel: 'Thursday',
    marketMultiplier: 1.0,
    marketNote: 'Standard appraisal',
    trafficMultiplier: 1.04,
    coldBrewBiasShift: 0.03,
    sitDwellMultiplier: 1.04,
    patienceDrainMultiplier: 1.0,
    rhythmLabel: 'Rising afternoon & dusk wave',
  },
  {
    id: 'fri',
    index: 4,
    shortLabel: 'Fri',
    fullLabel: 'Friday',
    marketMultiplier: 1.05,
    marketNote: 'Weekend demand uptick',
    trafficMultiplier: 1.12,
    coldBrewBiasShift: 0.06,
    sitDwellMultiplier: 1.08,
    patienceDrainMultiplier: 1.02,
    rhythmLabel: 'Busy afternoon & late service',
  },
  {
    id: 'sat',
    index: 5,
    shortLabel: 'Sat',
    fullLabel: 'Saturday',
    marketMultiplier: 1.15,
    marketNote: 'Peak weekend demand',
    trafficMultiplier: 1.2,
    coldBrewBiasShift: 0.08,
    sitDwellMultiplier: 1.14,
    patienceDrainMultiplier: 0.92,
    rhythmLabel: 'Peak traffic · High land market',
  },
  {
    id: 'sun',
    index: 6,
    shortLabel: 'Sun',
    fullLabel: 'Sunday',
    marketMultiplier: 1.1,
    marketNote: 'Warm weekend premium',
    trafficMultiplier: 0.98,
    coldBrewBiasShift: 0.02,
    sitDwellMultiplier: 1.26,
    patienceDrainMultiplier: 0.86,
    rhythmLabel: 'Slow, cozy lounge linger',
  },
] as const;

/**
 * Maps an in-game day number (1-indexed: Day 1 = Monday, Day 2 = Tuesday, ..., Day 7 = Sunday)
 * cycling cleanly forever.
 */
export function getWeekdayForDay(day: number): WeekdayProfile {
  const safeDay = Math.max(1, Math.floor(Number.isFinite(day) ? day : 1));
  return WEEKDAYS[(safeDay - 1) % WEEKDAYS.length];
}

export function getNextWeekday(day: number): WeekdayProfile {
  return getWeekdayForDay(day + 1);
}

/**
 * Gently modulates Time-of-Day pacing curves with the active Weekday profile
 * and World Setting flavor so the cafe breathes differently across the week.
 */
export function applyWeeklyAndSettingCurves(
  base: PhasePacingCurves,
  day: number,
  settingId: WorldSettingId = 'township'
): PhasePacingCurves {
  const weekday = getWeekdayForDay(day);
  const setting = WORLD_SETTINGS[settingId] ?? WORLD_SETTINGS.township;

  const trafficFactor = Math.max(
    0.72,
    Math.min(1.45, weekday.trafficMultiplier * setting.modifiers.trafficMultiplier)
  );

  return {
    ...base,
    spawnDelaySec: Math.max(1.2, Math.min(8.5, base.spawnDelaySec / trafficFactor)),
    coldBrewBias: Math.max(
      0.08,
      Math.min(0.88, base.coldBrewBias + weekday.coldBrewBiasShift + setting.modifiers.coldBrewBiasShift)
    ),
    sitDwellMultiplier: Math.max(
      0.7,
      Math.min(1.85, base.sitDwellMultiplier * weekday.sitDwellMultiplier * setting.modifiers.sitDwellMultiplier)
    ),
    patienceDrainMultiplier: Math.max(
      0.55,
      Math.min(1.25, base.patienceDrainMultiplier * weekday.patienceDrainMultiplier)
    ),
  };
}
