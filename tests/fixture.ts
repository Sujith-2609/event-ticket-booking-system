import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { createApplication } from '../server/app.ts';

export async function fixture(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'admit-one-'));
  const path = join(directory, 'test.sqlite');
  let now = Date.parse('2030-06-01T12:00:00Z');
  const { app, db } = createApplication(path, () => now);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  t.after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  async function request(
    method: string,
    route: string,
    body?: unknown,
    token?: string,
  ) {
    const response = await fetch(origin + '/api' + route, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      data: response.status === 204 ? null : await response.json(),
    };
  }
  async function user(name: string, admin = false): Promise<string> {
    const email = name + '@example.test';
    const result = await request('POST', '/auth/register', {
      email,
      password: 'test-pass-13579',
    });
    if (admin)
      db.prepare("UPDATE users SET role='admin' WHERE email=?").run(email);
    return result.data.token;
  }
  return {
    request,
    user,
    db,
    path,
    advance: (milliseconds: number) => {
      now += milliseconds;
    },
  };
}

export const sample = {
  code: 'NIGHT-01',
  name: 'Night Shift',
  venue: 'The Foundry',
  category: 'Concert',
  startsAt: '2030-07-10T18:00:00Z',
  price: 19.95,
  seatsAvailable: 4,
};
