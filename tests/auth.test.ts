import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fixture } from './fixture.ts';

const credentials = { email: 'Pat@Example.test', password: 'passphrase-123' };

test('registration persists a normal user, hashes secrets and issues a working bearer token', async (t) => {
  const { request, path } = await fixture(t);
  const result = await request('POST', '/auth/register', {
    ...credentials,
    role: 'admin',
  });
  assert.equal(result.status, 201);
  assert.deepEqual(result.data.user, {
    id: 1,
    email: 'pat@example.test',
    role: 'user',
  });
  assert.ok(result.data.token.length >= 32);
  const reader = new DatabaseSync(path, { readOnly: true });
  try {
    const row = reader.prepare('SELECT * FROM users').get()!;
    assert.notEqual(row.passwordHash, credentials.password);
    assert.notEqual(
      reader.prepare('SELECT tokenHash FROM sessions').get()!.tokenHash,
      result.data.token,
    );
  } finally {
    reader.close();
  }
  const login = await request('POST', '/auth/login', credentials);
  assert.equal(login.status, 200);
  assert.notEqual(login.data.token, result.data.token);
});

test('rejects duplicate normalized email, invalid credentials and malformed registration', async (t) => {
  const { request } = await fixture(t);
  await request('POST', '/auth/register', credentials);
  assert.equal(
    (
      await request('POST', '/auth/register', {
        ...credentials,
        email: ' pat@example.test ',
      })
    ).status,
    409,
  );
  for (const input of [
    { ...credentials, email: 'invalid' },
    { ...credentials, password: 'short' },
    {},
  ]) {
    assert.equal((await request('POST', '/auth/register', input)).status, 400);
  }
  for (const input of [
    { ...credentials, password: 'wrong-one' },
    { ...credentials, email: 'missing@example.test' },
  ]) {
    assert.equal((await request('POST', '/auth/login', input)).status, 401);
  }
});

test('all event and booking endpoints require a valid token', async (t) => {
  const { request } = await fixture(t);
  for (const [method, path] of [
    ['GET', '/events'],
    ['GET', '/events/search'],
    ['POST', '/events'],
    ['PUT', '/events/1'],
    ['DELETE', '/events/1'],
    ['POST', '/events/1/book'],
    ['POST', '/events/1/add-seats'],
    ['GET', '/bookings/me'],
    ['POST', '/bookings/1/cancel'],
  ]) {
    for (const token of [undefined, 'made-up'])
      assert.equal((await request(method, path, undefined, token)).status, 401);
  }
});
