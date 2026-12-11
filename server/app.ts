import express from 'express';
import { openDatabase } from './db.ts';
import { authentication, adminOnly } from './auth.ts';
import { publicEvent, type EventRow } from './event-model.ts';
import { errors } from './errors.ts';
import { eventRoutes } from './events.ts';
import { bookingRoutes } from './bookings.ts';

export function createApplication(path: string, now: () => number = Date.now) {
  const db = openDatabase(path);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  const auth = authentication(db, now);
  app.use('/api/auth', auth.router);
  app.use('/api', auth.protect);
  app.use('/api/events', eventRoutes(db, now));
  app.get('/api/admin/events', adminOnly, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM events WHERE archived=0 ORDER BY startsAt,id')
      .all() as EventRow[];
    res.json(rows.map(publicEvent));
  });
  app.use('/api', bookingRoutes(db, now));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });
  app.use(errors);
  return { app, db };
}
