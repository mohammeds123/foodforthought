import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import app from '../src/app.js';
import pool from '../src/db.js';

const resetScript = fileURLToPath(new URL('../scripts/db-reset.js', import.meta.url));

let baseUrl; // of the server started by startServer(); login() uses it

// Starts the API on a free port. close() also ends the MySQL pool so the test file can exit.
export async function startServer() {
  const server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  return {
    baseUrl,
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

// Signs in and returns the Cookie header for later requests:
// fetch(url, { headers: { Cookie: await login('staff', 'jordan@fft.local') } })
export async function login(role, email) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, email }),
  });
  if (res.status !== 200) throw new Error(`login('${role}', '${email}') answered ${res.status}`);
  return res.headers.getSetCookie()[0].split(';')[0];
}
