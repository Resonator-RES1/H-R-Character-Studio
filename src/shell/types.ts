/**
 * Shared Studio Shell primitives & contracts.
 *
 * Domain-agnostic so workbenches (Puppet Studio, Rooms/Buildings, Props, Swatches)
 * share the exact same orientation, clamping, and workbench routing types.
 */

export type StudioWorkbenchId = 'PUPPET' | 'ROOMS' | 'PROPS' | 'SWATCHES';

export type StudioRouteId = 'HUB' | StudioWorkbenchId;

export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
