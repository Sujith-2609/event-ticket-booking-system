import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
process.env.DB_PATH = join(mkdtempSync(join(tmpdir(),'admit-browser-')),'session.sqlite');
process.env.PORT = '4317';
await import('../../server/seed.ts');
await import('../../server/main.ts');
