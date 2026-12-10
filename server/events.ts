import { Router } from 'express';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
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

export function count(value: unknown, label: string, minimum = 1): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > 1000000)
    throw new ApiError(400, label + ' must be a whole number between ' + minimum + ' and 1000000.');
  return value;
}

function field(value: unknown, label: string, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new ApiError(400,'Enter a ' + label + ' of up to ' + max + ' characters.');
  return value.trim();
}
function cents(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1000000 ||
    Number(value.toFixed(2)) !== value) throw new ApiError(400,'Price must be between 0 and 1000000 with up to two decimal places.');
  return Math.round(value * 100);
}

type EventRow = { id:number; code:string; name:string; venue:string; category:string;
  startsAt:string; priceCents:number; seatsAvailable:number; archived:number };
export function findEvent(db: DatabaseSync, id: unknown) {
  const event = db.prepare('SELECT * FROM events WHERE id=? AND archived=0').get(String(id)) as EventRow | undefined;
  if (!event) throw new ApiError(404,'Event not found.');
  return event;
}
export function publicEvent({ priceCents, archived: _archived, ...event }: EventRow) {
  return { ...event, price: priceCents / 100 };
}

function writeEvent(db: DatabaseSync, input: Record<string, unknown>, id?: number) {
  const code = field(input.code,'code',40).toUpperCase();
  const name = field(input.name,'name'), venue = field(input.venue,'venue'), category = field(input.category,'category',60);
  const time = field(input.startsAt,'start time');
  if (!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(time) || !Number.isFinite(Date.parse(time)))
    throw new ApiError(400,'Enter a valid event date and time with a timezone.');
  const values = [code,name,venue,category,new Date(time).toISOString(),cents(input.price),count(input.seatsAvailable,'Available seats',0)];
  if (db.prepare('SELECT id FROM events WHERE code=? AND id<>?').get(code,id ?? 0)) throw new ApiError(409,'That event code is already in use.');
  if (id) db.prepare('UPDATE events SET code=?,name=?,venue=?,category=?,startsAt=?,priceCents=?,seatsAvailable=? WHERE id=?').run(...values,id);
  else id = Number(db.prepare('INSERT INTO events (code,name,venue,category,startsAt,priceCents,seatsAvailable) VALUES (?,?,?,?,?,?,?)').run(...values).lastInsertRowid);
  return publicEvent(findEvent(db,id));
}

function search(db: DatabaseSync, query: Record<string,unknown>, now: number) {
  const where = ['archived=0','startsAt>?'], args: SQLInputValue[] = [new Date(now).toISOString()];
  const read = (key: string) => {
    const v = query[key];
    if (v === undefined || v === '') return undefined;
    if (typeof v !== 'string') throw new ApiError(400,'Invalid ' + key + ' filter.');
    return v.trim();
  };
  for (const key of ['name','venue','category']) {
    const value = read(key);
    if (value) { where.push('instr(lower('+key+'),lower(?))>0'); args.push(value); }
  }
  const from = read('from'), to = read('to');
  for (const [value,lower] of [[from,true],[to,false]] as const) {
    if (!value) continue;
    const date = new Date(value+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0,10)!==value)
      throw new ApiError(400,'Use a calendar date in YYYY-MM-DD format.');
    where.push(lower ? 'startsAt>=?' : 'startsAt<=?');
    args.push(value + (lower ? 'T00:00:00.000Z' : 'T23:59:59.999Z'));
  }
  const min = read('minPrice'), max = read('maxPrice');
  for (const [value,lower] of [[min,true],[max,false]] as const) {
    if (value === undefined) continue;
    where.push(lower ? 'priceCents>=?' : 'priceCents<=?');
    args.push(cents(Number(value)));
  }
  if ((from && to && from>to) || (min && max && Number(min)>Number(max))) throw new ApiError(400,'The lower limit must precede the upper limit.');
  const rows = db.prepare('SELECT * FROM events WHERE '+where.join(' AND ')+' ORDER BY startsAt,id').all(...args);
  return (rows as EventRow[]).map(publicEvent);
}

export function eventRoutes(db: DatabaseSync, now: () => number) {
  createEventSchema(db);
  const router = Router();
  router.get(['/','/search'],(req,res) => { res.json(search(db,req.query,now())); });
  router.post('/',adminOnly,(req,res) => {
    res.status(201).json(transaction(db,()=>writeEvent(db, req.body ?? {})));
  });
  router.put('/:id',adminOnly,(req,res) => {
    res.json(transaction(db,()=>{
      const event = publicEvent(findEvent(db,req.params.id));
      return writeEvent(db,{...event,...req.body},event.id);
    }));
  });
  router.delete('/:id',adminOnly,(req,res) => {
    const result = db.prepare('UPDATE events SET archived=1 WHERE id=? AND archived=0').run(String(req.params.id));
    if (!result.changes) throw new ApiError(404,'Event not found.');
    res.sendStatus(204);
  });
  router.post('/:id/add-seats',adminOnly,(req,res) => {
    const seats = count(req.body?.seats,'Additional seats');
    res.json(transaction(db,()=>{
      const event = findEvent(db,req.params.id);
      count(event.seatsAvailable+seats,'Available seats',0);
      db.prepare('UPDATE events SET seatsAvailable=seatsAvailable+? WHERE id=?').run(seats,event.id);
      return publicEvent(findEvent(db,event.id));
    }));
  });
  return router;
}
