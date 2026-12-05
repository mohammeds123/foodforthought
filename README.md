# FoodForThought

Local food-bank app: React (`client/`), Express (`server/`), MySQL scripts (`db/`).

Read [ARCHITECTURE.md](ARCHITECTURE.md) before starting an issue: it covers commands, conventions, PR standards and what is built so far.

## Run

1. Start MySQL (port 3306). Homebrew MySQL is what this machine is using.
2. Copy `server/.env.example` to `server/.env` and set `DB_PASSWORD` and `SESSION_SECRET`.
3. Terminal 1: `cd server && npm run dev`
4. Terminal 2: `cd client && npm run dev`
5. App: http://localhost:5173 — health check: http://localhost:3000/api/health

## SQL scripts

Run as root:

1. Once: `db/00_create_database.sql` creates the database and the `fft_app` user.
2. Any time you want a fresh database: `db/01_foodforthought.sql` drops and recreates the tables, stored procedures, nightly event and seed data.

```bash
mysql -u root < db/00_create_database.sql
```

```bash
mysql -u root foodforthought < db/01_foodforthought.sql
```

`01_foodforthought.sql` uses `DELIMITER` for the stored procedures. That is a feature of the `mysql` command-line client, so load the file from the terminal rather than from an editor.

## SQLTools in VS Code

Install **SQLTools** and **SQLTools MySQL/MariaDB/TiDB**. This repo already has the connections in `.vscode/settings.json`.

Do not use port 3306 with the default MySQL protocol. Homebrew MySQL 26 uses `caching_sha2_password`, which SQLTools' default driver rejects. Use **X Protocol on port 33060**.

1. Open this folder in VS Code.
2. SQLTools sidebar (database icon) → Connections.
3. Connect to **FoodForThought** (root, empty password, `127.0.0.1:33060`).
4. Use it to browse tables and run queries. Rebuild the database from the terminal (see SQL scripts above).

If you create the connection by hand:

| Field | Value |
| --- | --- |
| Connection name | FoodForThought |
| Driver | MySQL |
| Server | `127.0.0.1` (not `localhost`) |
| Port | `33060` |
| Database | `foodforthought` |
| Username | `root` |
| Password | leave blank (this Homebrew install has no root password) |
| mysqlOptions.authProtocol | `xprotocol` |

The Express app user is `fft_app` / `change-me` on port 3306 (classic protocol via `mysql2`).
