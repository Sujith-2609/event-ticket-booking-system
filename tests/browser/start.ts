import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { startServer } from '../../server/http.ts';

export default async function setup() {
  const directory = mkdtempSync(join(tmpdir(), 'boxoffice-browser-'));
  const path = join(directory, 'session.sqlite');
  execFileSync(process.execPath, ['server/seed.ts'], { env: { ...process.env, DB_PATH: path } });
  const { server, db } = startServer(path, 0);
  await once(server, 'listening');
  process.env.BROWSER_TEST_DB = path;
  process.env.BROWSER_TEST_URL = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  return async () => {
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  };
}
