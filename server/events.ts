import { count, field, cents, findEvent, publicEvent } from './event-model.ts';
import { search } from './search.ts';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { adminOnly } from './auth.ts';
import { ApiError } from './errors.ts';
import { transaction } from './db.ts';

export function createEventSchema(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, venue TEXT NOT NULL,
    category TEXT NOT NULL, startsAt TEXT NOT NULL, priceCents INTEGER NOT NULL CHECK(priceCents>=0),
    seatsAvailable INTEGER NOT NULL CHECK(seatsAvailable>=0), archived INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE INDEX IF NOT EXISTS upcoming_events ON events(archived, startsAt);`);
}

function writeEvent(
  db: DatabaseSync,
  input: Record<string, unknown>,
  id?: number,
) {
  const code = field(input.code, 'code', 40).toUpperCase();
  const name = field(input.name, 'name'),
    venue = field(input.venue, 'venue'),
    category = field(input.category, 'category', 60);
  const time = field(input.startsAt, 'start time');
  if (
    !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(time) ||
    !Number.isFinite(Date.parse(time))
  )
    throw new ApiError(
      400,
      'Enter a valid event date and time with a timezone.',
    );
  const values = [
    code,
    name,
    venue,
    category,
    new Date(time).toISOString(),
    cents(input.price),
    count(input.seatsAvailable, 'Available seats', 0),
  ];
  if (
    db
      .prepare('SELECT id FROM events WHERE code=? AND id<>?')
      .get(code, id ?? 0)
  )
    throw new ApiError(409, 'That event code is already in use.');
  if (id)
    db.prepare(
      'UPDATE events SET code=?,name=?,venue=?,category=?,startsAt=?,priceCents=?,seatsAvailable=? WHERE id=?',
    ).run(...values, id);
  else
    id = Number(
      db
        .prepare(
          'INSERT INTO events (code,name,venue,category,startsAt,priceCents,seatsAvailable) VALUES (?,?,?,?,?,?,?)',
        )
        .run(...values).lastInsertRowid,
    );
  return publicEvent(findEvent(db, id));
}

export function eventRoutes(db: DatabaseSync, now: () => number) {
  createEventSchema(db);
  const router = Router();
  router.get(['/', '/search'], (req, res) => {
    res.json(search(db, req.query, now()));
  });
  router.post('/', adminOnly, (req, res) => {
    res.status(201).json(transaction(db, () => writeEvent(db, req.body ?? {})));
  });
  router.put('/:id', adminOnly, (req, res) => {
    res.json(
      transaction(db, () => {
        const event = publicEvent(findEvent(db, req.params.id));
        return writeEvent(db, { ...event, ...req.body }, event.id);
      }),
    );
  });
  router.delete('/:id', adminOnly, (req, res) => {
    const result = db
      .prepare('UPDATE events SET archived=1 WHERE id=? AND archived=0')
      .run(String(req.params.id));
    if (!result.changes) throw new ApiError(404, 'Event not found.');
    res.sendStatus(204);
  });
  router.post('/:id/add-seats', adminOnly, (req, res) => {
    const seats = count(req.body?.seats, 'Additional seats');
    res.json(
      transaction(db, () => {
        const event = findEvent(db, req.params.id);
        count(event.seatsAvailable + seats, 'Available seats', 0);
        db.prepare(
          'UPDATE events SET seatsAvailable=seatsAvailable+? WHERE id=?',
        ).run(seats, event.id);
        return publicEvent(findEvent(db, event.id));
      }),
    );
  });
  return router;
}
