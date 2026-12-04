# FoodForThought — Architecture & Engineering Guide

This is the team's single source of truth for how the project is built. Read all of it before you start an issue. Every pull request keeps section 2 current (see [4.6 Living doc rule](#46-living-doc-rule-mandatory)).

1. [Project overview & tech stack](#1-project-overview--tech-stack)
2. [What's built so far](#2-whats-built-so-far)
3. [Architectural invariants & shared contracts](#3-architectural-invariants--shared-contracts)
4. [Code quality & PR standards](#4-code-quality--pr-standards)

---

## 1. Project overview & tech stack

### 1.1 What the app does

FoodForThought is a local food-bank management app (CPSC 471 term project). Staff record donations as inventory lots, register households and their dietary needs, build hampers from eligible stock, and schedule and record pickups and deliveries. Volunteers keep their skills up to date and sign up for shifts. Households and donors sign in to see their own records.

The relational model and EERD are in `docs/FoodForThought_Relational_Model.pdf`. `db/01_schema.sql` implements its 19 relations exactly. The only table outside the course model is `APP_ACCOUNT` (login), added in #4.

### 1.2 Tech stack

Versions are the ones resolved in the committed lockfiles. Do not upgrade anything outside an issue that says so.

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | 22 LTS, **22.13 or newer** (required by Vite 8 and ESLint 10) |
| Database | MySQL | 26.10 (Homebrew locally; `mysql:26.10` image in CI) |
| HTTP server | Express | 5.3.0 |
| Sessions | express-session | 1.19.0, default in-memory store (sessions reset when the server restarts) |
| MySQL driver | mysql2 | 3.24.6, promise API |
| Password hashing | bcrypt | 6.0.0 |
| Config | dotenv | 18.0.9 |
| Dev reload | nodemon | 3.1.14 |
| UI | React, React DOM | 19.3.1 |
| Client routing | react-router-dom | 7.18.5 |
| Build / dev server | Vite, @vitejs/plugin-react | 8.3.5, 6.1.2 |
| Lint | ESLint (flat config) | 10.14.0 (client now; server from #2) |
| Server tests | `node:test`, `node:assert/strict` (built in) | from #2 |

The codebase is JavaScript (ES modules, `"type": "module"`) throughout. There is no TypeScript and therefore no typecheck step; the static checks are ESLint (both packages) and `vite build` (client).

### 1.3 Directory layout

```
foodforthought/
├── ARCHITECTURE.md              this document
├── README.md                    quick start and local MySQL / SQLTools notes
├── .prettierrc.json             shared formatting rules
├── .prettierignore              keeps Prettier off Markdown and lockfiles
├── .github/
│   └── pull_request_template.md
├── .vscode/                     shared editor config (SQLTools connections, recommended extensions)
├── db/                          MySQL scripts, always run in numeric order
│   ├── 00_create_database.sql     database + fft_app user (once, as root)
│   ├── 01_schema.sql              drops and recreates every table
│   ├── 02_procedures.sql          drops and recreates every stored procedure
│   ├── 03_events.sql              scheduled events
│   └── 04_seed.sql                truncates and reloads sample data
├── docs/                        course deliverables (relational model, EERD)
├── server/                      Express API on :3000
│   ├── .env.example
│   └── src/
│       ├── app.js               Express app, /api/health, starts listening
│       ├── db.js                shared mysql2 pool
│       ├── middleware/auth.js   login / role guards (sketch only until #4)
│       └── routes/<resource>.js design sketches, not mounted (until #2)
└── client/                      React SPA on :5173 (Vite proxies /api to :3000)
    └── src/
        ├── api/                 HTTP client: the only code that calls fetch
        ├── components/          shared UI components
        ├── context/             React context providers
        └── pages/{staff,volunteer,household,donor}/   one folder per role
```

Files that later issues introduce (`server/src/server.js`, `errors.js`, `validate.js`, `server/scripts/`, `server/test/`, `.github/workflows/`) are specified in section 3 and join this tree when they land.

### 1.4 Getting started

One-time setup (README.md covers MySQL and SQLTools in more detail):

1. Start MySQL on port 3306.
2. Create the database and the app user, as root:
   ```bash
   mysql -u root < db/00_create_database.sql
   ```
3. Load schema, procedures, events and seed data. From #2 on, `cd server && npm run db:reset` does this; until then:
   ```bash
   for f in db/01_schema.sql db/02_procedures.sql db/03_events.sql db/04_seed.sql; do mysql -u root foodforthought < "$f"; done
   ```
4. `cp server/.env.example server/.env`, then set `DB_PASSWORD=change-me` and a long random `SESSION_SECRET`.
5. Install dependencies from the lockfiles: `npm ci` in `server/` and in `client/`.

Day to day:

| Task | Directory | Command | Available |
|---|---|---|---|
| Run the API (auto-reload) | `server/` | `npm run dev` | now |
| Run the UI | `client/` | `npm run dev`, then open http://localhost:5173 | now |
| Health check | | http://localhost:3000/api/health returns `{"ok":true}` | now |
| Lint | `client/` | `npm run lint` | now |
| Build | `client/` | `npm run build` | now |
| Lint | `server/` | `npm run lint` | from #2 |
| Test | `server/` | `npm test` (**wipes and reloads your local database**) | from #2 |
| Rebuild the database | `server/` | `npm run db:reset` | from #2 |

---

## 2. What's built so far

> Living log. Every PR updates this section (rule 4.6). Add rows at the end of the relevant table. If two PRs collide here during a rebase, keep both rows.

_Last updated by #1._

### 2.1 Database

**Tables** (`db/01_schema.sql`)

| Table | Primary key | Notes |
|---|---|---|
| DONOR | Donor_ID | |
| STAFF | Staff_ID | |
| VOLUNTEER | Volunteer_ID | multivalued skills live in VOLUNTEER_SKILL |
| HOUSEHOLD | Household_ID | `chk_household_size` (> 0); Duplicate_Flag defaults to FALSE |
| FOOD_ITEM | Item_ID | `chk_low_stock` (≥ 0) |
| STORAGE_LOCATION | Location_ID | |
| DIETARY_NEED | Need_Name (natural key) | |
| DONATION | Donation_ID | Donor_ID and Staff_ID NOT NULL, ON DELETE RESTRICT; `chk_fund_amount` (≥ 0) |
| REQUIRES | (Household_ID, Need_Name) | household ↔ dietary need |
| TAGGED_AS | (Item_ID, Need_Name) | food item ↔ dietary need |
| HAMPER | Hamper_ID | Household_ID and Staff_ID NOT NULL |
| VOLUNTEER_SKILL | (Volunteer_ID, Skill) | |
| SHIFT | Shift_ID | Staff_ID NOT NULL (supervisor) |
| SIGN_UP | (Volunteer_ID, Shift_ID) | |
| INVENTORY_LOT | (Donation_ID, Lot_Line_No) | weak entity owned by DONATION; `chk_qty_on_hand` (≥ 0) |
| PACKED_FROM | (Hamper_ID, Donation_ID, Lot_Line_No) | `chk_qty_taken` (> 0) |
| FULFILLMENT | Fulfillment_ID | superclass of PICKUP and DELIVERY (disjoint, total) |
| PICKUP | Fulfillment_ID | `chk_proxy_name`: Proxy requires a name, Household forbids one |
| DELIVERY | Fulfillment_ID | `chk_one_driver`: exactly one of Driver_Staff_ID / Driver_Volunteer_ID |

**Stored procedures** (`db/02_procedures.sql`)

| Procedure | Behaviour | SIGNAL messages |
|---|---|---|
| `sp_build_hamper(p_household_id, p_staff_id)` | Creates a HAMPER and packs 1 unit from every lot that is Available, in stock, not past its expiry date, and whose item is tagged with **all** of the household's needs. Decrements stock and marks emptied lots Depleted. Does not return the new ID yet (#8). | `household does not exist`, `staff does not exist`, `No eligible inventory available` |
| `sp_create_pickup(p_hamper_id, p_scheduled_date, p_pickup_time, p_collector_type, p_proxy_name)` | FULFILLMENT (`Scheduled`) + PICKUP in one transaction. | none yet; an unknown hamper surfaces as a foreign-key error (#9) |
| `sp_create_delivery(p_hamper_id, p_scheduled_date, p_departure_time, p_arrival_time, p_driver_staff_id, p_driver_volunteer_id)` | FULFILLMENT (`Scheduled`) + DELIVERY in one transaction. | `exactly one driver must be provided`, `hamper does not exist` |
| `sp_record_pickup(p_fulfillment_id, p_status)` | Sets a pickup to `Succeeded` or `Failed`; at most one successful attempt per hamper. | `Invalid pickup status`, `Pickup fulfillment does not exist`, `Hamper already fulfilled successfully` |
| `sp_record_delivery(p_fulfillment_id, p_status, p_arrival_time)` | Sets a delivery's status and arrival time; at most one successful attempt per hamper. Does not validate the status value yet (#9). | `Fulfillment ID does not exist`, `Hamper already fulfilled successfully` |
| `sp_confirm_shift(p_volunteer_id, p_shift_id)` | Adds a SIGN_UP row. | `Volunteer does not exist`, `Shift does not exist`, `Volunteer already assigned to this shift` |
| `sp_low_stock()` | Items whose quantity on hand, excluding lots marked Expired, is below Low_Stock_Threshold. | none |

**Events** (`db/03_events.sql`): `ev_mark_expired_lots` runs daily at 00:15 and sets `Lot_Status = 'Expired'` on lots past their expiry date. It never deletes lots.

**Seed data** (`db/04_seed.sql`), as loaded, after the script's example UPDATE and DELETE:

| Table | Rows |
|---|---|
| DONOR | 1 Calgary Food Bank Partner (Organization); 2 Amina Khan (Individual) |
| STAFF | 1 Jordan Lee (Coordinator); 2 Sam Patel (Warehouse) |
| VOLUNTEER | 1 Riley Chen (skills: Driving, Sorting); 2 Morgan Diaz (Customer service) |
| HOUSEHOLD | 1 Taylor Nguyen (needs: Halal, Gluten-free); 2 Chris Walsh (needs: Dairy-free) |
| FOOD_ITEM | 1 2% Milk 2L (Dairy); 2 Brown Rice 1kg (Grain; tagged Halal, Gluten-free); 3 Canned Beans (Protein; tagged Halal) |
| STORAGE_LOCATION | 1 Cooler A; 2 Dry Shelf 1 |
| DIETARY_NEED | Halal, Gluten-free, Dairy-free |
| DONATION | 1 Food from donor 1; 2 Funds $250.00 from donor 2; both recorded by staff 1 |
| INVENTORY_LOT | (1,1) milk ×23, expires 2026-12-01; (1,2) rice ×40, expires 2027-06-01; (1,3) beans ×30, expires 2027-01-15; all Available |
| HAMPER | 1 for household 1; 2 for household 2 |
| FULFILLMENT | 1 pickup for hamper 1, Succeeded; 2 delivery for hamper 2, Scheduled, driven by volunteer 1 |
| SHIFT / SIGN_UP | shift 1 (2026-11-14, Warehouse sort): volunteers 1 and 2; shift 2 (2026-11-15, Hamper pack): **no volunteers** (#10) |

### 2.2 API endpoints

| Method | Path | Access | Behaviour |
|---|---|---|---|
| GET | `/api/health` | public | `200 {"ok":true}` when MySQL answers `SELECT 1` |

The nine files in `server/src/routes/` hold commented design sketches only and are not mounted (#2 mounts them).

### 2.3 UI routes

None. The client still renders the Vite starter page (replaced in #3). `src/api/`, `src/components/`, `src/context/` and `src/pages/<role>/` are empty (`.gitkeep`).

### 2.4 Tooling & CI

- Client: `npm run lint` and `npm run build` pass on `main`.
- Server: no lint config and no tests; `npm test` exits 1 with "no test specified" (#2).
- No CI workflow (#2).
- `server/node_modules` is no longer tracked; install with `npm ci` (#1).
- Shared formatting in `.prettierrc.json` (Markdown and lockfiles excluded by `.prettierignore`); PR template in `.github/pull_request_template.md` (#1).

### 2.5 Known gaps

Verified against MySQL 26.10 on 2026-12-04. Each row names the issue that resolves it; that issue's PR deletes the row.

| Gap | Resolved by |
|---|---|
| `APP_ACCOUNT` (login) table is still commented out | #4 |
| `sp_build_hamper` does not return the new Hamper_ID | #8 |
| `sp_create_pickup` lets an unknown hamper through to a raw foreign-key error (`sp_create_delivery` checks first) | #9 |
| `sp_record_delivery` accepts any status value (`'Banana'` is stored) | #9 |
| No procedure creates a SHIFT together with its first SIGN_UP (relational model §4, constraint 2) | #10 |
| Seed data leaves shift 2 with no sign-ups: the example DELETE removes its only row | #10 |
| `fft_app` exists only for `localhost` and `127.0.0.1`; connections through a Docker port mapping (CI) arrive from another host and are refused | #2 (CI-only grant) |
| Seed lot (1,1) passed its expiry date on 2026-12-01 but stays `Available` until the nightly event runs; `sp_build_hamper` already skips it by date | informational |

---

## 3. Architectural invariants & shared contracts

These rules let three people work in parallel without producing three styles. A rule changes only through an issue that says so, and that PR updates this section.

### 3.1 Where logic lives

1. **Business rules live in MySQL.** Participation constraints, stock eligibility, "one successful fulfillment per hamper", "exactly one driver" and similar rules are CHECK constraints or stored procedures. If a rule is missing, add it to the procedure; never re-implement it in Express or React.
2. **Express** authenticates, authorizes, validates the *shape* of a request (required fields, ID format), then runs parameterized SQL or `CALL`s a procedure. It holds no business state.
3. **React** renders data and forms. It never decides authorization; hiding a button is a convenience, and the server is the authority.
4. **A write that touches more than one table** goes through a stored procedure or runs in a single transaction (pattern in 3.4).

### 3.2 Database conventions

- **Names.** Tables are `UPPER_SNAKE` and singular. Columns are `Pascal_Snake` (`Contact_Name`). Surrogate keys are `<Entity>_ID INT AUTO_INCREMENT`. A foreign key keeps the name of the key it references; the only exception is `DELIVERY.Driver_Staff_ID` / `Driver_Volunteer_ID`.
- **Constraints.** `pk_<table>`, `fk_<child>_<parent>`, `chk_<rule>`. Foreign keys use `ON UPDATE CASCADE`. Use `ON DELETE RESTRICT` for parents that carry history (donor, staff, household, hamper) and `ON DELETE CASCADE` only for rows the parent owns (junction tables, subclasses, weak entities).
- **Procedures** are named `sp_<verb>_<noun>`, with parameters `p_` and locals `v_`. Events are named `ev_`. Body template:
  ```sql
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
      ROLLBACK;
      RESIGNAL;
  END;

  IF <invalid input> THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '<User-facing sentence>';
  END IF;

  START TRANSACTION;
  -- writes
  COMMIT;
  ```
- **SIGNAL messages are user-facing.** Use `SQLSTATE '45000'` and a short plain-English sentence with no table or column names. The API returns it verbatim and the UI displays it. Write new messages in sentence case; leave existing ones alone unless your issue changes that procedure.
- **A procedure that creates a row returns its key** as a one-row result set after `COMMIT`, named like the column: `SELECT v_hamper_id AS Hamper_ID;`. This applies to new procedures and to any existing procedure an issue modifies.
- **The scripts are the source of truth and stay re-runnable.** There is no migration tool; the database is rebuilt from `db/` every time. A new table needs its `CREATE TABLE` in dependency order, a `DROP TABLE IF EXISTS` line in the child-first list at the top of `01_schema.sql`, and a `TRUNCATE TABLE` line in `04_seed.sql`. A new procedure needs a `DROP PROCEDURE IF EXISTS` line at the top of `02_procedures.sql`.
- **Status vocabularies** are plain `VARCHAR` values shared by every layer. Use exactly these spellings:

  | Column | Values |
  |---|---|
  | `INVENTORY_LOT.Lot_Status` | `Available`, `Depleted`, `Expired` |
  | `FULFILLMENT.Status` | `Scheduled`, `Succeeded`, `Failed` |
  | `PICKUP.Collector_Type` | `Household`, `Proxy` |
  | `DONATION.Donation_Type` | `Food`, `Funds` |
  | `APP_ACCOUNT.Role` (#4) | `staff`, `volunteer`, `household`, `donor` |

- **Seed data is a test fixture.** It must satisfy every business rule: every hamper has a PACKED_FROM row, every shift a SIGN_UP row, every fulfillment exactly one subclass row. Only append: add rows at the end of an `INSERT` and never reorder or delete existing rows, so existing IDs stay stable.

### 3.3 API conventions

- **Routing.** One router per resource in `server/src/routes/<resource>.js`, mounted at `/api/<resource>`. #2 mounts all nine routers; feature issues add handlers to their own router and never edit the mount list in `app.js`. Register literal paths (`/me`, `/mine`) before parameter paths (`/:id`).
- **Access.** Every handler is wrapped in `requireLogin` or `requireRole(...)` (#4). The only public endpoints are `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout` and `GET /api/auth/me`.
- **Identity comes from the session.** "My" data (my skills, my sign-ups, my donations, my hampers) uses the IDs in `req.session.account`, never IDs from the body or the URL.
- **Requests.** JSON bodies with camelCase keys, e.g. `{ "householdId": 1, "scheduledDate": "2026-12-10" }`. Path IDs go through `parseId`; required body fields go through `requireFields` (both #2).
- **SQL.** Always `pool.query(sql, params)` with `?` placeholders; never interpolate values into SQL strings. List columns explicitly (no `SELECT *`). Give computed columns a `Pascal_Snake` alias in SQL (`COUNT(*) AS Item_Count`).
- **Calling procedures.** mysql2 returns `[resultSet, okPacket]` for a `CALL`:
  ```js
  const [results] = await pool.query('CALL sp_low_stock()');
  res.json(results[0]);
  ```
- **Responses.**

  | Request | Success response |
  |---|---|
  | `GET` a collection | `200` with an array of rows |
  | `GET` one item | `200` with the row, or `404 { "error": "<Thing> not found" }` |
  | `POST` that creates a row with a generated key | `201 { "<entity>Id": n }`, e.g. `{ "hamperId": 3 }` |
  | `POST` that creates a composite-key row (REQUIRES, SIGN_UP, ...) | `201 { "ok": true }` |
  | `PATCH` | `200 { "ok": true }` |
  | `DELETE` | `204` with an empty body |

- **Row shape.** Rows are returned with their MySQL column names unchanged (`Household_ID`, `Contact_Name`); there is no renaming layer in JS. When a response combines several result sets, the wrapper keys are camelCase and the values are raw rows: `{ "hamper": { "Hamper_ID": 3, ... }, "items": [ ... ] }`.
- **Wire types** (`db.js` sets `dateStrings: true` from #2): `DATE` is `"2026-12-10"`, `TIME` is `"14:00:00"`, `DECIMAL` is a string (`"250.00"`), `BOOLEAN` is `0` or `1`. Never send `Date` objects or reformat dates on the server.
- **Errors** always have the shape `{ "error": "<message>" }`. Throw `new HttpError(status, message)` for request problems and let MySQL errors propagate. Express 5 forwards rejected promises to the central `errorHandler` (#2), so do not wrap handlers in try/catch just to forward an error.

  | Cause | MySQL errno | HTTP | `error` |
  |---|---|---|---|
  | `HttpError` thrown by a route | | its status | its message |
  | Malformed JSON body | | 400 | `Malformed JSON body` |
  | Procedure `SIGNAL SQLSTATE '45000'` | 1644 | 400 | the SIGNAL text |
  | CHECK constraint violated | 3819 | 400 | MySQL's message |
  | NULL in a NOT NULL column, wrong type or date, value too long | 1048, 1292, 1366, 1406 | 400 | MySQL's message |
  | Referenced row does not exist | 1452 | 400 | `Referenced record does not exist` |
  | Duplicate key | 1062 | 409 | `Already exists` |
  | Row is still referenced | 1451 | 409 | `Record is in use and cannot be deleted` |
  | Unknown `/api/*` path | | 404 | `Not found` |
  | Anything else | | 500 | `Internal server error` (details are logged on the server only) |

### 3.4 Shared server modules

| Module | Exports | Introduced by |
|---|---|---|
| `src/db.js` | default `pool` (mysql2/promise) | existing |
| `src/app.js` | default `app`: the configured Express app; does not listen | #2 |
| `src/server.js` | starts `app` on `PORT` | #2 |
| `src/errors.js` | `HttpError`, `errorHandler`, `notFound` | #2 |
| `src/validate.js` | `parseId(value, label)` returns a positive integer or throws `HttpError(400)`; `requireFields(body, names)` throws `HttpError(400, 'Missing field: <name>')` | #2 |
| `src/middleware/auth.js` | `requireLogin`, `requireRole(...roles)` | #4 |
| `scripts/db-reset.js` | `npm run db:reset`: runs `db/01`–`04` through the `mysql` CLI as `DB_ADMIN_USER` | #2 |
| `test/helpers.js` | `startServer()`, `resetDb()` (#2); `login(username)` (#4) | #2, #4 |

**Session account.** Set at login (#4), read everywhere else, and returned as-is by `GET /api/auth/me`:

```js
req.session.account = {
  username: 'staff1',
  role: 'staff', // 'staff' | 'volunteer' | 'household' | 'donor'
  staffId: 1, // only the ID that matches the role is set; the others are null
  volunteerId: null,
  householdId: null,
  donorId: null,
};
```

**Transactions** outside a procedure (used by donation intake, #7):

```js
const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  // every statement uses conn.query(...)
  await conn.commit();
} catch (err) {
  await conn.rollback();
  throw err;
} finally {
  conn.release();
}
```

### 3.5 Client conventions

- **HTTP.** Every request goes through `src/api/client.js` (#3): `api.get(path)`, `api.post(path, body)`, `api.patch(path, body)`, `api.delete(path)`. Paths are relative to `/api` (`api.get('/households')`). The client sends and parses JSON, keeps the session cookie, and throws `ApiError` with `status` and `message` taken from `{ error }`. Nothing else calls `fetch`.
- **Loading data.** `useApi(path)` (#3) returns `{ data, error, loading, reload }`. Mutations call `api.*` in the event handler, then `reload()`.
- **Auth state.** `useAuth()` from `src/context/AuthContext.jsx` (#4) returns `{ account, login, logout }`.
- **Routes.** URLs are `/login`, `/staff/...`, `/volunteer/...`, `/household/...` and `/donor/...`. `App.jsx` owns the layout and the role guards (#4). Each role registers its pages in `src/pages/<role>/routes.jsx` as an array of `{ path, label, element }`; the navigation bar is generated from entries that have a `label`. Feature issues append to that array and do not edit `App.jsx`.
- **Files.** Components and pages are PascalCase `.jsx`, one component per file. Routed pages are named `<Name>Page.jsx` and live in their role's folder. Shared components go in `src/components/`. Non-component modules are camelCase `.js`.
- **Errors in the UI.** Show `error.message` verbatim next to the form or table that failed; SIGNAL messages are written for users.
- **Display.** Show dates and times exactly as the API sends them. Use the vocabularies in 3.2 verbatim.
- **Styling.** `src/index.css` (#3) holds the design tokens and the base styles for layout, forms, tables, buttons and messages; feature issues do not edit it. Page-specific styles go in a co-located `<Name>Page.css` imported by that page. No CSS frameworks or component libraries.

### 3.6 Testing contract

- Server tests use `node:test` and `node:assert/strict`, in `server/test/<resource>.test.js` (or `<resource>-<topic>.test.js` when a second issue tests the same router). `npm test` runs them **serially** (`--test-concurrency=1`) against your local `foodforthought` database.
- **`npm test` wipes and reloads your local database** from `db/01`–`04`. Do not keep data you care about in it.
- Every test file calls `await resetDb()` in `before()`. Tests inside one file may build on each other in order; files never depend on each other.
- Drive the real HTTP API: `const { baseUrl, close } = await startServer()`, then `fetch`. Sign in with `login(username)` (#4), which returns the cookie header to send. Extra fixtures may be arranged with direct SQL through `pool`; assertions go through HTTP.
- Assert on specific seed rows or on changes the test caused, never on total row counts (seed data only grows).
- Do not rely on seed dates being in the future. If a test needs unexpired or upcoming data, insert it inside the test relative to `CURDATE()`.
- Every endpoint is covered for: success, `401` when signed out, `403` for a wrong role, `400` for invalid input, and every SIGNAL message it can surface.
- The client has no automated tests. UI changes are verified by `npm run lint`, `npm run build` and the manual steps in the PR's "How to verify" section.

### 3.7 Code style

- Formatting follows `.prettierrc.json`: single quotes, semicolons, trailing commas, 2-space indent, 100 columns. Format only the files your issue touches. Markdown and lockfiles are excluded by `.prettierignore`, so editing one row of a table in this file never re-aligns the whole table.
- ES modules and `async`/`await` throughout; no callback APIs.
- Comments explain *why*, not *what*. No commented-out code. No `TODO` without an issue number.
- No stray `console.log`. The only logging is the server's start-up line and the error handler.

### 3.8 Environment variables (`server/.env`)

| Variable | Purpose | Local value |
|---|---|---|
| `PORT` | API port | `3000` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_USER`, `DB_PASSWORD` | app account used by Express | `fft_app`, `change-me` |
| `DB_NAME` | database | `foodforthought` |
| `SESSION_SECRET` | signs the session cookie | any long random string |
| `DB_ADMIN_USER`, `DB_ADMIN_PASSWORD` | used only by `db:reset` and the tests (#2) | `root`, empty |

`.env` is git-ignored. Never commit real secrets. Seed account passwords exist for local development only.

---

## 4. Code quality & PR standards

### 4.1 Claiming work

1. Pick an open issue labelled `ready`. Claim it only if every issue listed under **Blocked by** is closed.
2. Assign yourself and replace the `ready` label with `in-progress`.
3. Branch from an up-to-date `main` as `feat/<issue-number>-<short-slug>`, e.g. `feat/7-household-registry`.
4. One issue per branch and per PR.

### 4.2 Scope discipline

- Touch only the files the issue calls for, plus `ARCHITECTURE.md`. If another file genuinely has to change, explain why in the PR.
- No drive-by refactors, renames or reformatting of code you are not otherwise changing. Spotted a problem elsewhere? Open an issue.
- No dead code, commented-out code, placeholder components or speculative options "for later".
- No new dependencies unless the issue names them and says why. When it does, commit the resulting `package.json` and lockfile changes and nothing else in those files.
- Shared contracts in section 3 change only when the issue says so. List any such change under **Contract changes** in the PR.

### 4.3 Before opening a PR

Run the checks locally and make sure they pass:

```bash
cd server && npm run lint && npm test
```

```bash
cd client && npm run lint && npm run build
```

Then walk through your "How to verify" steps in the running app. There is no typecheck step (plain JavaScript).

### 4.4 Opening and merging the PR

1. Rebase on the latest `main` (`git fetch origin && git rebase origin/main`) and rerun the checks.
2. Use the issue title as the PR title. Start the body with `Closes #<number>` and fill in every section of the template.
3. Commit messages use the imperative mood with a subject of 72 characters or fewer, e.g. `Add household registry endpoints (#7)`.
4. CI (from #2) must be green and one teammate must approve.
5. Squash-merge, then delete the branch.

### 4.5 After merging

Check the issues that list yours under **Blocked by**. Any issue whose blockers are now all closed gets the `ready` label.

### 4.6 Living doc rule (mandatory)

Every PR updates this file before it merges:

- **Section 2:** add what you built — tables and columns, procedures with their SIGNAL messages, endpoints (method, path, access, behaviour), UI routes, shared modules, seed changes — and update "Last updated by".
- **Section 2.5:** delete every known-gap row your PR resolves.
- **Section 3:** record any new or changed contract.

Reviewers check the doc against the diff; a PR that leaves it stale is not merged. Conflicts in this file are expected when PRs land close together; resolve them by keeping both sides' rows.
