import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './db.ts';
import { count, findEvent } from './event-model.ts';
import { ApiError } from './errors.ts';

const selectBookings = `SELECT b.id,b.userId,b.tickets,b.totalCents,b.bookedAt,b.status,
  e.id AS eventId,e.name,e.code,e.category,e.venue,e.startsAt
  FROM bookings b JOIN events e ON b.eventId=e.id`;
type Booking = {
  id: number;
  userId: number;
  tickets: number;
  totalCents: number;
  bookedAt: string;
  status: string;
  eventId: number;
  name: string;
  code: string;
  category: string;
  venue: string;
  startsAt: string;
};
function receipt(b: Booking) {
  return {
    id: b.id,
    userId: b.userId,
    tickets: b.tickets,
    totalPrice: b.totalCents / 100,
    bookedAt: b.bookedAt,
    status: b.status,
    event: {
      id: b.eventId,
      name: b.name,
      code: b.code,
      category: b.category,
      venue: b.venue,
      startsAt: b.startsAt,
    },
  };
}

export function bookingRoutes(db: DatabaseSync, now: () => number) {
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), eventId INTEGER NOT NULL REFERENCES events(id),
    tickets INTEGER NOT NULL CHECK(tickets>=1), totalCents INTEGER NOT NULL CHECK(totalCents>=0), bookedAt TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled'))
  ) STRICT;
  CREATE INDEX IF NOT EXISTS personal_bookings ON bookings(userId,id DESC);`);
  const router = Router();
  function get(id: string | number) {
    const row = db.prepare(selectBookings + ' WHERE b.id=?').get(id) as
      Booking | undefined;
    if (!row) throw new ApiError(404, 'Booking not found.');
    return row;
  }
  router.post('/events/:id/book', (req, res) => {
    const tickets = count(req.body?.tickets, 'Tickets');
    const booking = transaction(db, () => {
      const event = findEvent(db, req.params.id),
        time = now();
      if (Date.parse(event.startsAt) <= time)
        throw new ApiError(409, 'Booking closes when the event starts.');
      if (tickets > event.seatsAvailable)
        throw new ApiError(409, 'There are not enough seats available.');
      db.prepare(
        'UPDATE events SET seatsAvailable=seatsAvailable-? WHERE id=?',
      ).run(tickets, event.id);
      const result = db
        .prepare(
          'INSERT INTO bookings(userId,eventId,tickets,totalCents,bookedAt) VALUES (?,?,?,?,?)',
        )
        .run(
          res.locals.user.id,
          event.id,
          tickets,
          tickets * event.priceCents,
          new Date(time).toISOString(),
        );
      return receipt(get(Number(result.lastInsertRowid)));
    });
    res.status(201).json(booking);
  });
  router.get('/bookings/me', (_req, res) => {
    const rows = db
      .prepare(selectBookings + ' WHERE b.userId=? ORDER BY b.id DESC')
      .all(res.locals.user.id) as Booking[];
    res.json(rows.map(receipt));
  });
  router.post('/bookings/:id/cancel', (req, res) => {
    res.json(
      transaction(db, () => {
        const b = get(req.params.id);
        if (b.userId !== res.locals.user.id)
          throw new ApiError(403, 'Only the person who booked can cancel.');
        if (b.status === 'cancelled')
          throw new ApiError(409, 'This booking has already been cancelled.');
        if (Date.parse(b.startsAt) <= now())
          throw new ApiError(409, 'Cancellation closes when the event starts.');
        db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(
          b.id,
        );
        db.prepare(
          'UPDATE events SET seatsAvailable=seatsAvailable+? WHERE id=?',
        ).run(b.tickets, b.eventId);
        return receipt(get(b.id));
      }),
    );
  });
  return router;
}
