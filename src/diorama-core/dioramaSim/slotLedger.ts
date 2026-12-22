/**
 * Hearth & Roast — Station, Seat & Queue Slot Reservation Manager
 *
 * Strictly zero React, zero DOM, and zero PixiJS/@pixi/3d imports.
 * Owns atomic slot claims (`default`, `barista`, `patron`) to prevent actor
 * double-booking on counters, appliances, seats, and queue stand-offs.
 */

import type {
  AffordanceId,
  ReservationEntry,
  ReservationLedger,
  ReservationSlot,
  SmartProp,
  SmartPropArchetypeId,
} from './dioramaSimTypes';

export function makeReservationKey(propId: string, slot: ReservationSlot = 'default'): string {
  return slot === 'default' ? propId : `${propId}:${slot}`;
}

export function createReservationLedger(): ReservationLedger {
  return {
    entries: new Map<string, ReservationEntry>(),
  };
}

export function getReservation(
  ledger: ReservationLedger,
  propId: string,
  slot: ReservationSlot = 'default'
): ReservationEntry | undefined {
  return ledger.entries.get(makeReservationKey(propId, slot));
}

export function isReservedByOther(
  ledger: ReservationLedger,
  propId: string,
  actorId: string,
  slot: ReservationSlot = 'default'
): boolean {
  const existing = ledger.entries.get(makeReservationKey(propId, slot));
  return existing !== undefined && existing.actorId !== actorId;
}

export function isPropReservedAny(ledger: ReservationLedger, propId: string): boolean {
  for (const entry of ledger.entries.values()) {
    if (entry.propId === propId) return true;
  }
  return false;
}

/**
 * Atomically claims `(propId, slot)` for `actorId`.
 * Rejects double-booking if another actor holds the same key.
 */
export function claimReservation(
  ledger: ReservationLedger,
  propId: string,
  actorId: string,
  affordanceId: AffordanceId,
  tick: number,
  slot: ReservationSlot = 'default'
): boolean {
  const key = makeReservationKey(propId, slot);
  const existing = ledger.entries.get(key);
  if (existing && existing.actorId !== actorId) {
    return false;
  }
  ledger.entries.set(key, {
    key,
    propId,
    slot,
    actorId,
    affordanceId,
    claimedTick: tick,
  });
  return true;
}

/**
 * Releases a specific `(propId, slot)` reservation if owned by `actorId`
 * (or unconditionally if `actorId` is omitted).
 */
export function releaseReservation(
  ledger: ReservationLedger,
  propId: string,
  slot: ReservationSlot = 'default',
  actorId?: string
): boolean {
  const key = makeReservationKey(propId, slot);
  const existing = ledger.entries.get(key);
  if (!existing) return false;
  if (actorId && existing.actorId !== actorId) return false;
  return ledger.entries.delete(key);
}

/**
 * Reaps all reservations held by a specific actor (used on exit, cancellation, or layout disruption).
 */
export function reapReservationsByActor(ledger: ReservationLedger, actorId: string): number {
  let removed = 0;
  for (const [key, entry] of ledger.entries.entries()) {
    if (entry.actorId === actorId) {
      ledger.entries.delete(key);
      removed++;
    }
  }
  return removed;
}

/**
 * Reaps all reservations targeting a specific prop across all slots (used when a prop is moved, stashed, or removed).
 */
export function reapReservationsByProp(ledger: ReservationLedger, propId: string): number {
  let removed = 0;
  for (const [key, entry] of ledger.entries.entries()) {
    if (entry.propId === propId) {
      ledger.entries.delete(key);
      removed++;
    }
  }
  return removed;
}

/**
 * Removes any stale reservations pointing to missing actors or missing props.
 */
export function reapOrphanReservations(
  ledger: ReservationLedger,
  validActorIds: ReadonlySet<string>,
  validPropIds: ReadonlySet<string>
): number {
  let removed = 0;
  for (const [key, entry] of ledger.entries.entries()) {
    if (!validActorIds.has(entry.actorId) || !validPropIds.has(entry.propId)) {
      ledger.entries.delete(key);
      removed++;
    }
  }
  return removed;
}

/**
 * Returns true when `(propId, slot)` is unreserved or already held by `actorId`.
 */
export function isStationSlotAvailable(
  ledger: ReservationLedger,
  propId: string,
  actorId: string,
  slot: ReservationSlot = 'default'
): boolean {
  return !isReservedByOther(ledger, propId, actorId, slot);
}

/**
 * Counts how many `lounge_seat` props currently hold an active reservation.
 */
export function getOccupiedSeatCount(
  ledger: ReservationLedger,
  props: readonly SmartProp[]
): number {
  let count = 0;
  for (let i = 0; i < props.length; i++) {
    const prop = props[i];
    if (prop.archetypeId !== 'lounge_seat') continue;
    if (ledger.entries.has(makeReservationKey(prop.id, 'default'))) {
      count += 1;
    }
  }
  return count;
}

/**
 * Finds the first placed prop matching `archetypeId` whose `(propId, slot)` is available to `actorId`.
 */
export function findAvailableStationProp(
  ledger: ReservationLedger,
  props: readonly SmartProp[],
  archetypeId: SmartPropArchetypeId,
  actorId: string,
  slot: ReservationSlot = 'default'
): SmartProp | null {
  for (let i = 0; i < props.length; i++) {
    const prop = props[i];
    if (prop.archetypeId !== archetypeId) continue;
    if (isStationSlotAvailable(ledger, prop.id, actorId, slot)) {
      return prop;
    }
  }
  return null;
}
