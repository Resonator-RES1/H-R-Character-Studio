/**
 * Shared Studio Shell primitives & contracts.
 *
 * Domain-agnostic so future workbenches (Rooms/Buildings, Props) share the exact
 * same orientation, clamping, and workbench routing types without importing any
 * character/puppet module.
 */

export type StudioWorkbenchId = 'PUPPET' | 'ROOMS' | 'PROPS' | 'SWATCHES';

export type StudioRouteId = 'HUB' | StudioWorkbenchId;

export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
