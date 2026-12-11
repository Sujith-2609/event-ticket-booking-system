import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, sample } from './fixture.ts';

test('organizer inventory includes past events and requires an admin account', async (t) => {
  const { request, user } = await fixture(t);
  const admin = await user('admin', true),
    guest = await user('guest');
  await request(
    'POST',
    '/events',
    { ...sample, startsAt: '2029-01-01T18:00:00Z' },
    admin,
  );
  assert.equal(
    (await request('GET', '/admin/events', undefined, guest)).status,
    403,
  );
  assert.equal(
    (await request('GET', '/admin/events', undefined, admin)).data[0].code,
    sample.code,
  );
});

test('only admins create, edit, remove and replenish events', async (t) => {
  const { request, user } = await fixture(t);
  const admin = await user('organizer', true),
    guest = await user('visitor');
  const created = await request('POST', '/events', sample, admin);
  assert.equal(created.status, 201);
  const path = '/events/' + created.data.id;
  for (const [method, route, body] of [
    ['POST', '/events', sample],
    ['PUT', path, { name: 'Changed' }],
    ['DELETE', path, undefined],
    ['POST', path + '/add-seats', { seats: 10 }],
  ] as const)
    assert.equal((await request(method, route, body, guest)).status, 403);
  const updated = await request(
    'PUT',
    path,
    { name: 'Night Edition', price: 22 },
    admin,
  );
  assert.equal(updated.data.name, 'Night Edition');
  assert.equal(updated.data.venue, sample.venue);
  assert.equal(
    (await request('POST', path + '/add-seats', { seats: 2 }, admin)).data
      .seatsAvailable,
    6,
  );
  for (const seats of [0, -1, 1.5, '2'])
    assert.equal(
      (await request('POST', path + '/add-seats', { seats }, admin)).status,
      400,
    );
  assert.equal((await request('DELETE', path, undefined, admin)).status, 204);
  assert.deepEqual(
    (await request('GET', '/events', undefined, guest)).data,
    [],
  );
  assert.equal(
    (await request('PUT', path, { name: 'Lost' }, admin)).status,
    404,
  );
});

test('event codes are unique across create and update and failures preserve the event', async (t) => {
  const { request, user } = await fixture(t);
  const token = await user('host', true);
  const add = (body: unknown) => request('POST', '/events', body, token);
  await add(sample);
  const duplicate = await add({ ...sample, code: ' night-01 ' });
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.data.error, /code/i);
  const second = await add({ ...sample, code: 'DAY-02' });
  assert.equal(
    (
      await request(
        'PUT',
        '/events/' + second.data.id,
        { code: sample.code },
        token,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        'PUT',
        '/events/' + second.data.id,
        { code: 'DAY-02' },
        token,
      )
    ).status,
    200,
  );
  for (const change of [
    { price: -1 },
    { price: 0.001 },
    { seatsAvailable: 1.5 },
    { venue: ' ' },
    { startsAt: 'later' },
    { code: '' },
  ])
    assert.equal(
      (await add({ ...sample, code: 'NEW', ...change })).status,
      400,
    );
});

test('upcoming listings are time ordered and support combined inclusive search criteria', async (t) => {
  const { request, user } = await fixture(t);
  const token = await user('editor', true);
  for (const event of [
    sample,
    {
      ...sample,
      code: 'B',
      name: 'Open Studio',
      venue: 'Annex',
      category: 'Theatre',
      price: 0,
      startsAt: '2030-06-08T18:00:00Z',
    },
    { ...sample, code: 'PAST', startsAt: '2030-06-01T12:00:00Z' },
  ])
    await request('POST', '/events', event, token);
  const get = (query: string) =>
    request('GET', '/events/search?' + query, undefined, token);
  assert.deepEqual(
    (await request('GET', '/events', undefined, token)).data.map(
      (e: { code: string }) => e.code,
    ),
    ['B', sample.code],
  );
  for (const query of [
    'name=shift',
    'venue=FOUN',
    'category=concert',
    'from=2030-07-10&to=2030-07-10',
    'minPrice=19.95&maxPrice=19.95',
    'name=night&venue=foundry&minPrice=10&category=Concert',
  ]) {
    assert.deepEqual(
      (await get(query)).data.map((e: { code: string }) => e.code),
      [sample.code],
    );
  }
  assert.deepEqual((await get('name=shift&category=Theatre')).data, []);
  assert.deepEqual(
    (await get('maxPrice=0')).data.map((e: { code: string }) => e.code),
    ['B'],
  );
  for (const query of [
    'from=tomorrow',
    'minPrice=abc',
    'maxPrice=-1',
    'minPrice=10&maxPrice=1',
    'from=2030-07-10&to=2030-07-01',
  ])
    assert.equal((await get(query)).status, 400);
});
