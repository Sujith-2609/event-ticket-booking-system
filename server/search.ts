import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { ApiError } from './errors.ts';
import { cents, publicEvent, type EventRow } from './event-model.ts';

export function search(
  db: DatabaseSync,
  query: Record<string, unknown>,
  now: number,
) {
  const where = ['archived=0', 'startsAt>?'],
    args: SQLInputValue[] = [new Date(now).toISOString()];
  const read = (key: string) => {
    const v = query[key];
    if (v === undefined || v === '') return undefined;
    if (typeof v !== 'string')
      throw new ApiError(400, 'Invalid ' + key + ' filter.');
    return v.trim();
  };
  for (const key of ['name', 'venue', 'category']) {
    const value = read(key);
    if (value) {
      where.push('instr(lower(' + key + '),lower(?))>0');
      args.push(value);
    }
  }
  const from = read('from'),
    to = read('to');
  for (const [value, lower] of [
    [from, true],
    [to, false],
  ] as const) {
    if (!value) continue;
    const date = new Date(value + 'T00:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(+date) ||
      date.toISOString().slice(0, 10) !== value
    )
      throw new ApiError(400, 'Use a calendar date in YYYY-MM-DD format.');
    where.push(lower ? 'startsAt>=?' : 'startsAt<=?');
    args.push(value + (lower ? 'T00:00:00.000Z' : 'T23:59:59.999Z'));
  }
  const min = read('minPrice'),
    max = read('maxPrice');
  for (const [value, lower] of [
    [min, true],
    [max, false],
  ] as const) {
    if (value === undefined) continue;
    where.push(lower ? 'priceCents>=?' : 'priceCents<=?');
    args.push(cents(Number(value)));
  }
  if ((from && to && from > to) || (min && max && Number(min) > Number(max)))
    throw new ApiError(400, 'The lower limit must precede the upper limit.');
  const rows = db
    .prepare(
      'SELECT * FROM events WHERE ' +
        where.join(' AND ') +
        ' ORDER BY startsAt,id',
    )
    .all(...args);
  return (rows as EventRow[]).map(publicEvent);
}
