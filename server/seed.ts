import { openDatabase, transaction } from './db.ts';
import { createEventSchema } from './events.ts';
const db = openDatabase(process.env.DB_PATH || 'data/boxoffice.sqlite');
const shows = [
  ['AH-01', 'After Hours', 'The Foundry', 'Concert', 3, 20, 3500, 36],
  ['FF-02', 'Form & Function', 'Assembly Hall', 'Conference', 5, 10, 1800, 120],
  ['CC-03', 'Centre Court', 'Civic Arena', 'Sports', 7, 14, 2400, 18],
  ['TT-04', 'The Tempest', 'Lantern Theatre', 'Theatre', 9, 19, 2800, 0],
  ['OS-05', 'Open Studio', 'Eastside Works', 'Workshop', 11, 11, 0, 24],
  ['SB-06', 'Sunday Brass', 'Mercer Gardens', 'Concert', 14, 17, 1500, 48],
] as const;
try {
  createEventSchema(db);
  transaction(db, () => {
    const insert =
      db.prepare(`INSERT INTO events(code,name,venue,category,startsAt,priceCents,seatsAvailable)
      VALUES (?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING`);
    for (const [
      code,
      name,
      venue,
      category,
      days,
      hour,
      price,
      seats,
    ] of shows) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + days);
      date.setUTCHours(hour, 0, 0, 0);
      insert.run(code, name, venue, category, date.toISOString(), price, seats);
    }
  });
  console.log('Sample program is ready.');
} finally {
  db.close();
}
