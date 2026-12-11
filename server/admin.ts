import { openDatabase } from './db.ts';
const email = process.argv[2]?.trim().toLowerCase();
if (!email)
  throw new Error('Usage: npm run admin -- registered-email@example.com');
const db = openDatabase(process.env.DB_PATH || 'data/boxoffice.sqlite');
try {
  const result = db
    .prepare("UPDATE users SET role='admin' WHERE email=?")
    .run(email);
  if (!result.changes)
    throw new Error('Register that account in the app first.');
  console.log('Organizer access granted. Sign in again to open Manage events.');
} finally {
  db.close();
}
