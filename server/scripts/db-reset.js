// npm run db:reset: rebuilds the local database from db/01_foodforthought.sql.
// The script uses DELIMITER, which only the mysql command-line client understands,
// so it is piped through that client rather than run with mysql2.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../db/01_foodforthought.sql', import.meta.url));

// The defaults are the local values in ARCHITECTURE.md 3.8, for a .env made before #3.
const host = process.env.DB_HOST || 'localhost';
const user = process.env.DB_ADMIN_USER || 'root';

const result = spawnSync('mysql', ['-h', host, '-u', user], {
  input: sql,
  stdio: ['pipe', 'inherit', 'inherit'],
  // MYSQL_PWD keeps the password out of the process list.
  env: { ...process.env, MYSQL_PWD: process.env.DB_ADMIN_PASSWORD ?? '' },
});

if (result.error) {
  console.error(
    `Could not run the mysql command-line client (is it on your PATH?): ${result.error.message}`,
  );
  process.exit(1);
}
if (result.status !== 0) {
  console.error('Database reset failed (see the mysql error above).');
  process.exit(1);
}
console.log('Database rebuilt from db/01_foodforthought.sql');
