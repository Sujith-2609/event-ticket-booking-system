import express from 'express';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { createApplication } from './app.ts';

export function startServer(path: string, port: number, host = '127.0.0.1') {
  const { app, db } = createApplication(path);
  const dist = resolve('dist');
  if (existsSync(resolve(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
  }
  return { server: app.listen(port, host), db };
}
