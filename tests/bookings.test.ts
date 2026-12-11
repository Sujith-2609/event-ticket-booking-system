import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, sample } from './fixture.ts';

async function setup(t: TestContext) {
  const f = await fixture(t);
  const admin = await f.user('host', true),
    alice = await f.user('alice'),
    bob = await f.user('bob');
  const { data: event } = await f.request('POST', '/events', sample, admin);
  const path = '/events/' + event.id;
  const book = (tickets: unknown, token = alice) =>
    f.request('POST', path + '/book', { tickets }, token);
  const cancel = (id: number, token = alice) =>
    f.request('POST', '/bookings/' + id + '/cancel', {}, token);
  const listing = async (token = alice) =>
    (await f.request('GET', '/bookings/me', undefined, token)).data;
  const seats = () =>
    f.db.prepare('SELECT seatsAvailable FROM events WHERE id=?').get(event.id)!
      .seatsAvailable;
  return { ...f, admin, alice, bob, event, path, book, cancel, listing, seats };
}

test('booking stores owner, time, ticket count and historical total in personal history', async (t) => {
  const f = await setup(t);
  const result = await f.book(3);
  assert.equal(result.status, 201);
  assert.equal(f.seats(), 1);
  const b = result.data;
  assert.equal(b.event.id, f.event.id);
  assert.equal(b.tickets, 3);
  assert.equal(b.status, 'confirmed');
  assert.equal(b.totalPrice, 59.85);
  assert.equal(b.bookedAt, '2030-06-01T12:00:00.000Z');
  await f.request('PUT', f.path, { price: 22 }, f.admin);
  assert.equal((await f.listing())[0].totalPrice, 59.85);
  assert.deepEqual(await f.listing(f.bob), []);
  assert.ok(
    f.db.prepare('SELECT userId FROM bookings WHERE id=?').get(b.id)!.userId,
  );
});

test('invalid quantities, missing events and overselling leave inventory and history intact', async (t) => {
  const f = await setup(t);
  for (const tickets of [0, -1, 1.2, '2', null, 5]) {
    const result = await f.book(tickets);
    assert.ok([400, 409].includes(result.status));
    assert.ok(result.data.error);
    assert.equal(f.seats(), 4);
  }
  assert.deepEqual(await f.listing(), []);
  assert.equal(
    (await f.request('POST', '/events/999/book', { tickets: 1 }, f.alice))
      .status,
    404,
  );
  assert.equal((await f.cancel(999)).status, 404);
});

test('simultaneous requests cannot claim the same last seats', async (t) => {
  const f = await setup(t);
  const replies = await Promise.all([f.book(4), f.book(4, f.bob)]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409]);
  assert.equal(f.seats(), 0);
  assert.equal((await f.listing()).length + (await f.listing(f.bob)).length, 1);
});

test('only the owner may cancel, and two cancellation attempts restore seats once', async (t) => {
  const f = await setup(t);
  const { data: b } = await f.book(2);
  assert.equal((await f.cancel(b.id, f.bob)).status, 403);
  assert.equal(f.seats(), 2);
  const replies = await Promise.all([f.cancel(b.id), f.cancel(b.id)]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal(f.seats(), 4);
  assert.equal((await f.listing())[0].status, 'cancelled');
});

test('booking and cancellation close exactly at the start time', async (t) => {
  const f = await setup(t);
  const { data: b } = await f.book(1);
  await f.request('PUT', f.path, { startsAt: '2030-06-02T12:00:00Z' }, f.admin);
  f.advance(86400000);
  assert.equal((await f.book(1)).status, 409);
  assert.equal((await f.cancel(b.id)).status, 409);
  assert.equal(f.seats(), 3);
  assert.equal((await f.listing())[0].status, 'confirmed');
});

test('removing a listed event preserves existing booking records and owner cancellation', async (t) => {
  const f = await setup(t);
  const { data: b } = await f.book(1);
  await f.request('DELETE', f.path, undefined, f.admin);
  assert.equal((await f.book(1)).status, 404);
  assert.equal((await f.listing())[0].event.name, sample.name);
  assert.equal((await f.cancel(b.id)).status, 200);
});
