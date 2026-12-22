/**
 * Hearth & Roast — Shared Zero-Allocation Prop Animator
 *
 * Single `tick(dt, timeNormalized, nightWarmth)` loop updating all animated props
 * in-place with deterministic phase hashes and ZERO per-frame heap allocations:
 * - Foliage sway (`WIND_ZONE_MULTIPLIERS`: indoor 0.35x, glasshouse 0.65x, patio 1.0x)
 * - Rising espresso / pour-over steam puffs
 * - Tabletop candle & glasshouse string-light warm flicker (night-reactive)
 * - Bakery wall clock hands synced to `timeNormalized`
 * - Sleeping ginger café cat gentle breathing cycle
 */

import type { Container3D, FlatMaterial, Material3D, Mesh3D } from '@pixi/3d';
import { WIND_ZONE_MULTIPLIERS, WindZoneId } from '../dioramaSim/dioramaPlacement/propTypes';

export interface FoliageSwayHandle {
  kind: 'foliage_sway';
  target: Container3D;
  phaseHash: number;
  windZone: WindZoneId;
  windSwayScale: number;
  /** Base Y yaw in degrees preserved while adding Z-tilt / X-tilt sway */
  baseYawDeg: number;
  /** Maximum angular amplitude at 1.0x patio breeze (degrees) */
  maxAmplitudeDeg: number;
}

export interface SteamPulseHandle {
  kind: 'steam';
  target: Container3D;
  baseY: number;
  phaseHash: number;
}

export interface CandleFlickerHandle {
  kind: 'candle_flicker';
  flameMesh: Mesh3D | null;
  glowQuad: Mesh3D | null;
  emissiveMat: Material3D | null;
  glowMat: FlatMaterial | null;
  phaseHash: number;
  baseGlowAlpha: number;
  baseEmissiveStrength: number;
}

export interface ClockHandsHandle {
  kind: 'clock';
  hourHand: Container3D;
  minuteHand: Container3D;
}

export interface CatBreathingHandle {
  kind: 'cat_breathe';
  bodyPivot: Container3D;
  phaseHash: number;
  baseScaleY: number;
}

export type PropAnimationHandle =
  | FoliageSwayHandle
  | SteamPulseHandle
  | CandleFlickerHandle
  | ClockHandsHandle
  | CatBreathingHandle;

/** Deterministic phase hash in `[0, 2π)` from a prop's stable instanceId */
export function hashPropPhase(instanceId: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < instanceId.length; i++) {
    h ^= instanceId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ((h % 10000) / 10000) * Math.PI * 2;
}

/**
 * Pure helper computing the instantaneous sway angle (degrees) for any foliage prop.
 * Exported separately for deterministic Node unit verification of `0.35 / 0.65 / 1.0` scaling.
 */
export function sampleFoliageSwayDeg(
  elapsedSec: number,
  phaseHash: number,
  windZone: WindZoneId,
  windSwayScale = 1.0,
  maxAmplitudeDeg = 5.5
): number {
  const zoneMult = WIND_ZONE_MULTIPLIERS[windZone];
  const primary = Math.sin(elapsedSec * 1.45 + phaseHash);
  const gust = Math.sin(elapsedSec * 0.62 + phaseHash * 1.7) * 0.35;
  return (primary * 0.78 + gust * 0.22) * maxAmplitudeDeg * zoneMult * windSwayScale;
}

export class PropAnimator {
  private handles: PropAnimationHandle[] = [];
  private elapsedSec = 0;

  clear(): void {
    this.handles.length = 0;
  }

  register(handle: PropAnimationHandle): void {
    this.handles.push(handle);
  }

  getHandleCount(): number {
    return this.handles.length;
  }

  getElapsedSeconds(): number {
    return this.elapsedSec;
  }

  /**
   * Advances all registered prop animations in-place with zero per-frame allocations.
   */
  tick(dtSec: number, timeNormalized: number, nightWarmth: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dtSec));
    this.elapsedSec += safeDt;
    const t = this.elapsedSec;
    const clampedNight = Math.max(0, Math.min(1, nightWarmth));
    const handles = this.handles;

    for (let i = 0; i < handles.length; i++) {
      const h = handles[i];
      switch (h.kind) {
        case 'foliage_sway': {
          const deg = sampleFoliageSwayDeg(
            t,
            h.phaseHash,
            h.windZone,
            h.windSwayScale,
            h.maxAmplitudeDeg
          );
          h.target.angle.set(deg * 0.28, h.baseYawDeg, deg);
          break;
        }

        case 'steam': {
          const cycle = (t * 0.55 + h.phaseHash) % 1;
          const rise = cycle * 0.22;
          const s = 0.72 + Math.sin(cycle * Math.PI) * 0.45;
          h.target.position.y = h.baseY + rise;
          h.target.scale.set(s, s, s);
          break;
        }

        case 'candle_flicker': {
          const flicker =
            0.88 +
            Math.sin(t * 7.8 + h.phaseHash) * 0.08 +
            Math.sin(t * 13.4 + h.phaseHash * 2.1) * 0.04;
          const strength = clampedNight * flicker;

          if (h.emissiveMat?.emissive) {
            h.emissiveMat.emissive.strength = h.baseEmissiveStrength * strength;
          }
          if (h.glowMat) {
            h.glowMat.alpha = h.baseGlowAlpha * strength;
          }
          if (h.glowQuad) {
            h.glowQuad.visible = clampedNight > 0.04;
          }
          if (h.flameMesh) {
            h.flameMesh.visible = clampedNight > 0.04;
            h.flameMesh.scale.y = 0.9 + flicker * 0.16;
          }
          break;
        }

        case 'clock': {
          // Map timeNormalized [0..1] across 06:00..22:30 (16.5 in-game hours)
          const totalHours = 6 + timeNormalized * 16.5;
          const hourDeg = -((totalHours % 12) / 12) * 360;
          const minDeg = -((totalHours % 1) * 360);
          h.hourHand.angle.set(0, 0, hourDeg);
          h.minuteHand.angle.set(0, 0, minDeg);
          break;
        }

        case 'cat_breathe': {
          const breathe = Math.sin(t * 1.35 + h.phaseHash) * 0.065;
          h.bodyPivot.scale.y = h.baseScaleY * (1 + breathe);
          h.bodyPivot.scale.x = 1 - breathe * 0.35;
          break;
        }
      }
    }
  }
}
