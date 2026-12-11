import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router, type RequestHandler } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ApiError } from './errors.ts';
import { transaction } from './db.ts';

const derive = promisify(scrypt);
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
type User = { id: number; email: string; role: 'user' | 'admin' };

export function authentication(db: DatabaseSync, now: () => number) {
  const router = Router();
  function issue(user: User) {
    const token = randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expiresAt<=?').run(now());
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
      digest(token),
      user.id,
      now() + 7 * 86400000,
    );
    return { token, user };
  }
  router.post('/register', async (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password = req.body?.password;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new ApiError(400, 'Enter a valid email address.');
    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      password.length > 128
    )
      throw new ApiError(400, 'Use a password between 8 and 128 characters.');
    const salt = randomBytes(16).toString('hex');
    const hash = (await derive(password, salt, 64)) as Buffer;
    const session = transaction(db, () => {
      const result = db
        .prepare(
          'INSERT INTO users(email,passwordHash) VALUES (?,?) ON CONFLICT(email) DO NOTHING',
        )
        .run(email, salt + ':' + hash.toString('hex'));
      if (!result.changes)
        throw new ApiError(409, 'An account already uses that email.');
      return issue({ id: Number(result.lastInsertRowid), email, role: 'user' });
    });
    res.status(201).json(session);
  });
  router.post('/login', async (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password = req.body?.password;
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email) as
      (User & { passwordHash: string }) | undefined;
    const [salt, hex] = (
      user?.passwordHash ?? 'invalid:' + '00'.repeat(64)
    ).split(':');
    if (typeof password !== 'string' || password.length > 128)
      throw new ApiError(401, 'Email or password is incorrect.');
    const actual = (await derive(password, salt, 64)) as Buffer;
    if (!timingSafeEqual(actual, Buffer.from(hex, 'hex')) || !user)
      throw new ApiError(401, 'Email or password is incorrect.');
    res.json(issue({ id: user.id, email: user.email, role: user.role }));
  });
  const protect: RequestHandler = (req, res, next) => {
    const token = req
      .get('authorization')
      ?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
    const user =
      token &&
      db
        .prepare(
          `SELECT u.id,u.email,u.role FROM users u JOIN sessions s ON u.id=s.userId
      WHERE s.tokenHash=? AND s.expiresAt>?`,
        )
        .get(digest(token), now());
    if (!user) throw new ApiError(401, 'Sign in to continue.');
    res.locals.user = user;
    next();
  };
  return { router, protect };
}
export const adminOnly: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== 'admin')
    throw new ApiError(403, 'Administrator access is required.');
  next();
};
