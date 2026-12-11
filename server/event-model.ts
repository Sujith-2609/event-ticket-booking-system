import type { DatabaseSync } from 'node:sqlite';
import { ApiError } from './errors.ts';

export function count(value: unknown, label: string, minimum = 1): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > 1000000
  )
    throw new ApiError(
      400,
      label + ' must be a whole number between ' + minimum + ' and 1000000.',
    );
  return value;
}

export function field(value: unknown, label: string, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new ApiError(
      400,
      'Enter a ' + label + ' of up to ' + max + ' characters.',
    );
  return value.trim();
}
export function cents(value: unknown) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1000000 ||
    Number(value.toFixed(2)) !== value
  )
    throw new ApiError(
      400,
      'Price must be between 0 and 1000000 with up to two decimal places.',
    );
  return Math.round(value * 100);
}

export type EventRow = {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  priceCents: number;
  seatsAvailable: number;
  archived: number;
};
export function findEvent(db: DatabaseSync, id: unknown) {
  const event = db
    .prepare('SELECT * FROM events WHERE id=? AND archived=0')
    .get(String(id)) as EventRow | undefined;
  if (!event) throw new ApiError(404, 'Event not found.');
  return event;
}
export function publicEvent({
  priceCents,
  archived: _archived,
  ...event
}: EventRow) {
  return { ...event, price: priceCents / 100 };
}
