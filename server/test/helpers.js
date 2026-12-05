import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import app from '../src/app.js';
import pool from '../src/db.js';

const resetScript = fileURLToPath(new URL('../scripts/db-reset.js', import.meta.url));

// Starts the API on a free port. close() also ends the MySQL pool so the test file can exit.
export async function startServer() {
  const server = app.listen(0);
  await once(server, 'listening');
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api`,
    close: async () => {
      server.close();
      await once(server, 'close');
      await pool.end();
    },
  };
}

// Reloads tables, procedures and seed data, exactly like npm run db:reset.
export async function resetDb() {
  await promisify(execFile)(process.execPath, [resetScript]);
}
