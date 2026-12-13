# FoodForThought — Architecture & Engineering Guide

This is the team's single source of truth for how the project is built. Read all of it before you start an issue. Every pull request keeps section 2 current (see [4.6 Living doc rule](#46-living-doc-rule-mandatory)).

1. [Project overview & tech stack](#1-project-overview--tech-stack)
2. [What's built so far](#2-whats-built-so-far)
3. [Architectural invariants & shared contracts](#3-architectural-invariants--shared-contracts)
4. [Code quality & PR standards](#4-code-quality--pr-standards)

---

## 1. Project overview & tech stack

### 1.1 What the app does

FoodForThought is a web app for a volunteer-run food bank (CPSC 471 term project). After signing in, each user lands in one of four portals:

- **Staff:** record donors, donations and inventory lots; watch expiring and low stock; register households and their dietary needs; build hampers; schedule pickups and deliveries; register volunteers and create shifts; view reports.
- **Volunteers:** help build hampers, see and record their own deliveries, browse shifts and sign up.
- **Households:** see their hampers and pickup or delivery status, and keep their contact details current.
- **Donors:** see their donations and what each contained, and keep their contact details current.

**The blueprint** is the team's course design. Build what it describes and nothing more:

- `docs/FoodForThought_Relational_Model.pdf`: the relational model, the EERD, participation constraints and assumptions.
- Progress Report 3 (Functional Design & SQL DDL): hierarchy chart, use-case diagram, function descriptions and the DDL.

`db/01_foodforthought.sql` implements the Report 3 DDL as submitted: 19 tables, the stored procedures and the nightly event. Like Report 3, it is a single script. The only addition is three CHECK constraints for status vocabularies (#2). Treat the schema and the procedures as fixed. A change to either needs an issue that says why.

### 1.2 Feature map

Every function in the Report 3 hierarchy chart, and the issue that builds it.

| Portal | Functions (Report 3) | Issue |
|---|---|---|
| Login | Select Role and Sign In, Route to Role Portal, Sign Out | #5 |
| Staff › Donations | Add Donor, Record Donation, Add Inventory Lot | #8 |
| Staff › Inventory | View Expiring Soon, View Low Stock, Update Lot Status | #9 |
| Staff › Households | Register Household, Assign Dietary Needs | #7 |
| Staff › Hampers | Build Hamper (with its packing list) | #10 |
| Staff › Hampers | Schedule Fulfillment (Create Pickup or Create Delivery), Record Pickup | #11 |
| Staff › Volunteers | Register Volunteer, Create Shift | #12 |
| Staff › Reports | Donations Report, Inventory Report, Deliveries Report | #13 |
| Volunteer | Build Hamper (with its packing list) | #10 |
| Volunteer | View My Deliveries, Record Delivery | #11 |
| Volunteer | Browse Open Shifts, Sign Up for Shift | #12 |
| Household | View My Hamper Status, View Delivery Status | #10 |
| Household | Update Contact Info | #7 |
| Donor | View My Donations, View Donation Details, Update Contact Info | #8 |

Not in the blueprint, so not planned: passwords and self-registration (sign-in is by role and email), editing or deleting records beyond the functions above, and notifications ("Send Stock Alerts" is the on-screen low-stock list).

### 1.3 Tech stack

Versions are the ones resolved in the committed lockfiles. Do not upgrade anything outside an issue that says so.

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | 22 LTS, **22.13 or newer** (required by Vite 8 and ESLint 10) |
| Database | MySQL | 26.10 (Homebrew locally; `mysql:26.10` image in CI) |
| HTTP server | Express | 5.3.0 |
| Sessions | express-session | 1.19.0, default in-memory store (sessions reset when the server restarts) |
| MySQL driver | mysql2 | 3.24.6, promise API |
| Config | dotenv | 18.0.9 |
| Dev reload | nodemon | 3.1.14 |
| UI | React, React DOM | 19.3.1 |
| Client routing | react-router-dom | 7.18.5 |
| Build / dev server | Vite, @vitejs/plugin-react | 8.3.5, 6.1.2 |
| Lint | ESLint (flat config) | 10.16.0, client only |
| Server tests | `node:test`, `node:assert/strict` | built into Node |
| CI | GitHub Actions (`actions/checkout`, `actions/setup-node`) | v7 |

The codebase is JavaScript (ES modules, `"type": "module"`) throughout. There is no TypeScript and therefore no typecheck step. The checks are the server tests, ESLint on the client and `vite build`.

### 1.4 Directory layout

```
foodforthought/
├── ARCHITECTURE.md              this document
├── README.md                    quick start and local MySQL / SQLTools notes
├── .prettierrc.json             shared formatting rules
├── .prettierignore              keeps Prettier off Markdown and lockfiles
├── .github/
│   ├── pull_request_template.md
│   └── workflows/ci.yml         server tests and client lint + build on every PR
├── .vscode/                     shared editor config (SQLTools connections, recommended extensions)
├── db/                          MySQL scripts, run as root
│   ├── 00_create_database.sql     database + fft_app user (once)
│   └── 01_foodforthought.sql      rebuilds tables, procedures, the event and seed data
├── docs/                        course deliverables (relational model, EERD)
├── server/                      Express API on :3000
│   ├── .env.example
│   ├── scripts/db-reset.js      npm run db:reset
│   ├── src/
│   │   ├── server.js            starts the app on PORT (npm run dev / npm start)
│   │   ├── app.js               builds the app: middleware, /api/health, routers, error handling
│   │   ├── db.js                shared mysql2 pool
│   │   ├── errors.js            HttpError, notFound, errorHandler
│   │   ├── validate.js          parseId, requireFields
│   │   ├── middleware/auth.js   requireLogin, requireRole
│   │   └── routes/<resource>.js one router per resource, all mounted
│   └── test/                    node:test files (*.test.js) and helpers.js
└── client/                      React SPA on :5173 (Vite proxies /api to :3000)
    └── src/
        ├── main.jsx             mounts App
        ├── App.jsx              the router: every page renders inside Layout
        ├── index.css            base styles (3.5)
        ├── api/                 client.js (the only code that calls fetch) and useApi.js
        ├── components/          shared UI components (Layout.jsx, RequireRole.jsx, ContactForm.jsx, InventoryLotTable.jsx)
        ├── context/             AuthContext.jsx (AuthProvider) and useAuth.js
        └── pages/               HomePage, LoginPage, NotFoundPage and portalRoutes.js
            └── {staff,volunteer,household,donor}/   one folder per role, each with routes.jsx
```

### 1.5 Getting started

One-time setup (README.md covers MySQL and SQLTools in more detail):

1. Start MySQL on port 3306. The `mysql` command-line client must be on your `PATH` (Homebrew installs it with the server).
2. Create the database and the app user, as root:
   ```bash
   mysql -u root < db/00_create_database.sql
   ```
3. `cp server/.env.example server/.env`, then set `DB_PASSWORD=change-me` and a long random `SESSION_SECRET`.
4. Install dependencies from the lockfiles: `npm ci` in `server/` and in `client/`.
5. Load the tables, procedures, event and seed data:
   ```bash
   cd server && npm run db:reset
   ```

Day to day:

| Task | Directory | Command |
|---|---|---|
| Run the API (auto-reload) | `server/` | `npm run dev` |
| Run the UI | `client/` | `npm run dev`, then open http://localhost:5173 |
| Health check | | http://localhost:3000/api/health returns `{"ok":true}` |
| Lint | `client/` | `npm run lint` |
| Build | `client/` | `npm run build` |
| Test | `server/` | `npm test` (**wipes and reloads your local database**) |
| Rebuild the database | `server/` | `npm run db:reset` |

---

## 2. What's built so far

> Living log. Every PR updates this section (rule 4.6). Add rows at the end of the relevant table. If two PRs collide here during a rebase, keep both rows.

_Last updated by #13; pre-submission fixes._

### 2.1 Database

All of it lives in `db/01_foodforthought.sql`, in four sections: tables, stored procedures, events and seed data.

**Tables**

| Table | Primary key | Notes |
|---|---|---|
| DONOR | Donor_ID | |
| STAFF | Staff_ID | |
| VOLUNTEER | Volunteer_ID | multivalued skills live in VOLUNTEER_SKILL |
| HOUSEHOLD | Household_ID | `chk_household_size` (> 0); Duplicate_Flag defaults to FALSE |
| FOOD_ITEM | Item_ID | `chk_low_stock` (≥ 0) |
| STORAGE_LOCATION | Location_ID | |
| DIETARY_NEED | Need_Name (natural key) | |
| DONATION | Donation_ID | Donor_ID and Staff_ID NOT NULL, ON DELETE RESTRICT; `chk_fund_amount` (≥ 0); `chk_donation_type` (Food, Funds, Mixed) |
| REQUIRES | (Household_ID, Need_Name) | household ↔ dietary need |
| TAGGED_AS | (Item_ID, Need_Name) | food item ↔ dietary need |
| HAMPER | Hamper_ID | Household_ID and Staff_ID NOT NULL |
| VOLUNTEER_SKILL | (Volunteer_ID, Skill) | |
| SHIFT | Shift_ID | Staff_ID NOT NULL (supervisor) |
| SIGN_UP | (Volunteer_ID, Shift_ID) | |
| INVENTORY_LOT | (Donation_ID, Lot_Line_No) | weak entity owned by DONATION; `chk_qty_on_hand` (≥ 0); `chk_lot_status` (Available, Depleted, Expired) |
| PACKED_FROM | (Hamper_ID, Donation_ID, Lot_Line_No) | `chk_qty_taken` (> 0) |
| FULFILLMENT | Fulfillment_ID | superclass of PICKUP and DELIVERY (disjoint, total); `chk_fulfillment_status` (Scheduled, Succeeded, Failed) |
| PICKUP | Fulfillment_ID | `chk_proxy_name`: Collector_Type is Household, Proxy or NULL; Proxy requires a name, Household forbids one |
| DELIVERY | Fulfillment_ID | `chk_one_driver`: exactly one of Driver_Staff_ID / Driver_Volunteer_ID |

**Stored procedures.** None returns a result set except `sp_low_stock`. Report 3 lists their outputs as "None".

| Procedure | Behaviour | SIGNAL messages |
|---|---|---|
| `sp_build_hamper(p_household_id, p_staff_id)` | Creates a HAMPER and packs 1 unit from every lot that is Available, in stock, not past its expiry date, and whose item is tagged with **all** of the household's needs. Decrements stock and marks emptied lots Depleted. Rolls back if nothing is eligible, so a hamper never exists without a lot. | `household does not exist`, `staff does not exist`, `No eligible inventory available` |
| `sp_create_pickup(p_hamper_id, p_scheduled_date, p_pickup_time, p_collector_type, p_proxy_name)` | FULFILLMENT (`Scheduled`) + PICKUP in one transaction. | none; an unknown hamper fails its foreign key (errno 1452) |
| `sp_create_delivery(p_hamper_id, p_scheduled_date, p_departure_time, p_arrival_time, p_driver_staff_id, p_driver_volunteer_id)` | FULFILLMENT (`Scheduled`) + DELIVERY in one transaction. | `exactly one driver must be provided`, `hamper does not exist` |
| `sp_record_pickup(p_fulfillment_id, p_status)` | Sets a pickup to `Succeeded` or `Failed`; at most one successful attempt per hamper. A pickup that is already `Succeeded` cannot be changed to another status. | `Invalid pickup status`, `Pickup fulfillment does not exist`, `Hamper already fulfilled successfully`, `Succeeded pickup cannot be changed` |
| `sp_record_delivery(p_fulfillment_id, p_status, p_arrival_time)` | Sets a delivery to `Succeeded` or `Failed` and updates its arrival time; at most one successful attempt per hamper. A delivery that is already `Succeeded` cannot be changed to another status. | `Invalid delivery status`, `Fulfillment ID does not exist`, `Hamper already fulfilled successfully`, `Succeeded delivery cannot be changed` |
| `sp_confirm_shift(p_volunteer_id, p_shift_id)` | Adds a SIGN_UP row. | `Volunteer does not exist`, `Shift does not exist`, `Volunteer already assigned to this shift` |
| `sp_low_stock()` | Returns `Item_ID`, `Item_Name`, `Food_Category`, `Low_Stock_Threshold`, `Quantity_On_Hand` for items whose stock, excluding lots marked Expired, is below the threshold. | none |

**Events:** `ev_mark_expired_lots` runs daily at 00:15 and sets `Lot_Status = 'Expired'` on lots past their expiry date. It never deletes lots.

**Seed data**, as loaded, after the script's example UPDATE and DELETE. The emails are the sign-in emails from #5.

| Table | Rows |
|---|---|
| DONOR | 1 Calgary Food Bank Partner (Organization, give@example.org); 2 Amina Khan (Individual, amina@example.com) |
| STAFF | 1 Jordan Lee (Coordinator, jordan@fft.local); 2 Sam Patel (Warehouse, sam@fft.local) |
| VOLUNTEER | 1 Riley Chen (riley@example.com; skills: Driving, Sorting); 2 Morgan Diaz (morgan@example.com; Customer service) |
| HOUSEHOLD | 1 Taylor Nguyen (taylor@example.com; needs: Halal, Gluten-free); 2 Chris Walsh (chris@example.com; needs: Dairy-free) |
| FOOD_ITEM | 1 2% Milk 2L (Dairy); 2 Brown Rice 1kg (Grain; tagged Halal, Gluten-free); 3 Canned Beans (Protein; tagged Halal); 4 Apple Juice 1L (Beverage; tagged Dairy-free) |
| STORAGE_LOCATION | 1 Cooler A; 2 Dry Shelf 1 |
| DIETARY_NEED | Halal, Gluten-free, Dairy-free |
| DONATION | 1 Food from donor 1; 2 Funds $250.00 from donor 2; both recorded by staff 1; 3 Food from donor 1, recorded by staff 1 |
| INVENTORY_LOT | (1,1) milk ×24, expires 2026-12-01; (1,2) rice ×40, expires 2027-06-01; (1,3) beans ×30, expires 2027-01-15; all Available. (3,1) apple juice ×0, no expiry, Depleted (last unit packed for hamper 2) |
| HAMPER | 1 for household 1; 2 for household 2 |
| FULFILLMENT | 1 pickup for hamper 1, Succeeded; 2 delivery for hamper 2, Scheduled, driven by volunteer 1 |
| SHIFT / SIGN_UP | shift 1 (2026-11-14, Warehouse sort): volunteers 1 and 2; shift 2 (2026-11-15, Hamper pack): no volunteers yet (an open shift) |

### 2.2 API endpoints

| Method | Path | Access | Behaviour |
|---|---|---|---|
| GET | `/api/health` | public | `200 {"ok":true}` when MySQL answers `SELECT 1` |
| POST | `/api/auth/login` | public | `{ role, email }`. Looks up the email in the role's own table (STAFF, VOLUNTEER, HOUSEHOLD or DONOR; lowest ID if several match), starts a new session and returns `200 { role, id, name }`. `400` `Missing field: role` / `Missing field: email`, `Invalid role`, `Invalid email` (not text); `401` `Account not found` |
| POST | `/api/auth/logout` | public | ends the session; `204` |
| GET | `/api/auth/me` | public | `200` with the session account, or `null` when signed out |
| GET | `/api/lookups/dietary-needs` | staff | `Need_Name`, `Need_Type`, ordered by name |
| GET | `/api/lookups/food-items` | staff | `Item_ID`, `Item_Name`, `Food_Category`, ordered by name |
| GET | `/api/lookups/locations` | staff | `Location_ID`, `Location_Name`, `Storage_Type`, ordered by name |
| GET | `/api/lookups/donors` | staff | `Donor_ID`, `Donor_Name`, ordered by name |
| GET | `/api/lookups/volunteers` | staff | `Volunteer_ID`, `Volunteer_Name`, ordered by name |
| GET | `/api/lookups/staff` | staff, volunteer | `Staff_ID`, `Staff_Name`, ordered by name (a volunteer building a hamper names the supervising staff member) |
| GET | `/api/lookups/households` | staff, volunteer | `Household_ID`, `Contact_Name`, ordered by name (the household picker for building hampers) |
| POST | `/api/donors` | staff | `{ donorName, donorType, email, phone }` (`donorName` required) → `201 { donorId }` |
| GET | `/api/donors/me` | donor | session donor's `Donor_Name`, `Donor_Type`, `Email`, `Phone`, or `404 Donor not found` |
| PATCH | `/api/donors/me` | donor | any of `{ email, phone }`; other keys are ignored (so `Donor_Name` cannot change) → `200 { ok: true }`, or `404 Donor not found` when the row no longer exists |
| POST | `/api/donations` | staff | `{ donorId, donationType, fundAmount, dateReceived }` (`fundAmount` and `dateReceived` optional; `Date_Received = COALESCE(?, CURDATE())`; `Staff_ID` comes from the session) → `201 { donationId }`; `chk_donation_type` and `chk_fund_amount` → `400` |
| GET | `/api/donations` | staff | `Donation_ID`, `Date_Received`, `Donation_Type`, `Fund_Amount`, `Donor_Name`, `Staff_Name`, `Lot_Count`, newest first |
| GET | `/api/donations/mine` | donor | the Report 3 "View My Donations" query: `Donation_ID`, `Date_Received`, `Donation_Type`, `Fund_Amount`, ordered by `Date_Received` descending |
| GET | `/api/donations/:id/lots` | staff, donor | `Lot_Line_No`, `Item_Name`, `Food_Category`, `Location_Name`, `Quantity_On_Hand`, `Expiry_Date`, `Lot_Status`, by `Lot_Line_No`; `404 Donation not found` for an unknown ID or another donor's donation |
| POST | `/api/donations/:id/lots` | staff | `{ itemId, locationId, quantity, expiryDate }` → one `INSERT … SELECT` numbering the new lot one past the donation's highest `Lot_Line_No`, status `Available` → `201 { ok: true }`; unknown donation, item or location → `400 Referenced record does not exist`; CHECK failures → `400` |
| GET | `/api/households` | staff | `Household_ID`, `Contact_Name`, `Phone`, `Email`, `City`, `Household_Size`, `Registration_Date`, `Duplicate_Flag`, ordered by `Contact_Name` |
| POST | `/api/households` | staff | `{ contactName, phone, email, street, city, postalCode, householdSize }` (`contactName` required) → Report 3 INSERT with `Registration_Date = CURDATE()` → `201 { householdId }`; `householdSize` 0 → `400` from `chk_household_size` |
| GET | `/api/households/me` | household | session household's `Contact_Name`, `Phone`, `Email`, `Street`, `City`, `Postal_Code`, or `404 Household not found` |
| PATCH | `/api/households/me` | household | any of `{ phone, email, street, city, postalCode }`; other keys are ignored (so `Contact_Name` cannot change) → `200 { ok: true }`, or `404 Household not found` when the row no longer exists (including an empty body) |
| GET | `/api/households/:id` | staff | every `HOUSEHOLD` column, or `404 Household not found` |
| GET | `/api/households/:id/needs` | staff | `Need_Name`, `Need_Type`, ordered by name |
| POST | `/api/households/:id/needs` | staff | `{ needName }` → `201 { ok: true }`; unknown household or need → `400 Referenced record does not exist`; already assigned → `409 Already exists` |
| DELETE | `/api/households/:id/needs/:needName` | staff | `204`, or `404 Dietary need not assigned` when the household does not have it |
| POST | `/api/hampers` | staff, volunteer | `{ householdId, staffId }` → `CALL sp_build_hamper(householdId, <staff ID>)` → `201 { ok: true }` (staff uses session ID; volunteer requires `staffId`). SIGNAL messages → `400` |
| GET | `/api/hampers` | staff, volunteer | `Hamper_ID`, `Build_Date`, `Household_ID`, `Contact_Name`, `Staff_Name`, `Item_Count` (sum of `Quantity_Taken`), newest first |
| GET | `/api/hampers/mine` | household | session household's hampers (`Hamper_ID`, `Build_Date`, `Status`, `Scheduled_Date`, `Fulfillment_Type`, `Pickup_Time`, `Departure_Time`, `Arrival_Time`), one row per attempt (nulls when none), newest first |
| GET | `/api/hampers/:id` | staff, volunteer | `{ hamper, items }` packing list (`hamper`: `Hamper_ID`, `Build_Date`, `Contact_Name`, `Staff_Name`; `items`: `Item_Name`, `Food_Category`, `Donation_ID`, `Lot_Line_No`, `Location_Name`, `Quantity_Taken`), or `404 Hamper not found` |
| GET | `/api/volunteers` | staff | `Volunteer_ID`, `Volunteer_Name`, `Start_Date`, `Email`, `Phone`, `Skills` (comma-separated from VOLUNTEER_SKILL, `null` when none), ordered by name |
| POST | `/api/volunteers` | staff | `{ volunteerName, startDate, email, phone }`, only `volunteerName` required (blank optional fields stored as NULL) → `201 { volunteerId }`. `400` `Missing field: volunteerName` |
| POST | `/api/volunteers/:id/skills` | staff | `{ skill }`, trimmed → `201 { ok: true }`. `400` `Missing field: skill`, `Invalid skill` (not text), longer than 50 characters; `409` `Already exists`; `400` `Referenced record does not exist` for an unknown volunteer |
| GET | `/api/shifts` | staff, volunteer | `Shift_ID`, `Shift_Date`, `Start_Time`, `End_Time`, `Duty`, `Staff_Name`, `Volunteer_Names` (comma-separated, `null` when none), `Is_Signed_Up` (1 when the session's volunteer has signed up; always 0 for staff), newest first |
| POST | `/api/shifts` | staff | `{ shiftDate, startTime, endTime, duty }` with `Staff_ID` from the session → `201 { shiftId }`. `400` `Missing field: shiftDate` |
| POST | `/api/shifts/:id/signup` | volunteer | `CALL sp_confirm_shift(<session ID>, id)` → `201 { ok: true }`. SIGNAL messages → `400` |
| GET | `/api/fulfillments` | staff | every attempt, newest first (`Scheduled_Date`, then `Fulfillment_ID`): `Fulfillment_ID`, `Fulfillment_Type` (`Pickup` or `Delivery`), `Status`, `Scheduled_Date`, `Hamper_ID`, `Contact_Name`, `Pickup_Time`, `Collector_Type`, `Proxy_Name`, `Departure_Time`, `Arrival_Time`, `Driver_Name` (staff or volunteer name) |
| GET | `/api/fulfillments/mine` | volunteer | Report 3 "View My Deliveries" for the session's volunteer: `Fulfillment_ID`, `Scheduled_Date`, `Status`, `Contact_Name`, `Street`, `City`, `Postal_Code`, `Departure_Time`, `Arrival_Time`, newest first |
| POST | `/api/fulfillments/pickup` | staff | `{ hamperId, scheduledDate, pickupTime, collectorType, proxyName }` (all but `proxyName` required) → `CALL sp_create_pickup` → `201 { ok: true }`. Unknown hamper → `400 Referenced record does not exist`; `chk_proxy_name` → `400` |
| POST | `/api/fulfillments/delivery` | staff | `{ hamperId, scheduledDate, departureTime, arrivalTime, driverStaffId, driverVolunteerId }` (`arrivalTime` optional; give one driver ID) → `CALL sp_create_delivery` → `201 { ok: true }`. SIGNAL messages → `400` |
| PATCH | `/api/fulfillments/:id/pickup` | staff | `{ status }` → `CALL sp_record_pickup` → `200 { ok: true }`; a `Succeeded` pickup cannot be changed. SIGNAL messages → `400` |
| PATCH | `/api/fulfillments/:id/delivery` | staff, volunteer | `{ status, arrivalTime }` (`arrivalTime` optional) → `CALL sp_record_delivery` → `200 { ok: true }`; a `Succeeded` delivery cannot be changed. A volunteer may record only a delivery they drive, otherwise `404 Delivery not found`. SIGNAL messages → `400` |
| GET | `/api/inventory/lots` | staff | `Donation_ID`, `Lot_Line_No`, `Item_Name`, `Food_Category`, `Location_Name`, `Quantity_On_Hand`, `Expiry_Date`, `Lot_Status`, by `Expiry_Date` with undated lots last |
| GET | `/api/inventory/expiring` | staff | the same columns for `Available` lots with stock whose `Expiry_Date` is from today through 7 days from today, soonest first |
| GET | `/api/inventory/low-stock` | staff | the rows of `CALL sp_low_stock()`; `Quantity_On_Hand` arrives as a DECIMAL string (3.3) |
| PATCH | `/api/inventory/lots/:donationId/:lotLineNo` | staff | `{ lotStatus }` → the Report 3 `UPDATE INVENTORY_LOT SET Lot_Status = ?` → `200 { ok: true }`, including when the status is unchanged, or `404 Lot not found` when the lot does not exist; `chk_lot_status` → `400` |
| GET | `/api/reports/donations` | staff | Report 3 "Donations Report": per month and type, `Month` (`YYYY-MM`), `Donation_Type`, `Donation_Count`, `Total_Funds` (sum of `Fund_Amount` as a DECIMAL string, `"0.00"` when none), newest month first |
| GET | `/api/reports/inventory` | staff | Report 3 "Inventory Report": per food item, `Item_Name`, `Food_Category`, `Low_Stock_Threshold`, `Quantity_Available` (stock in `Available` lots, 0 when none), `Lot_Count` (`Available` lots), ordered by category, then name |
| GET | `/api/reports/deliveries` | staff | Report 3 "Deliveries Report": `Fulfillment_Type` (`Pickup` or `Delivery`), `Status`, `Attempt_Count`, ordered by type, then status |
| any | any other `/api/*` path | public | `404 {"error":"Not found"}` |

All eleven routers in `server/src/routes/` are mounted at `/api/<resource>`; `auth`, `lookups`, `donors`, `donations`, `inventory`, `households`, `hampers`, `fulfillments`, `shifts`, `volunteers` and `reports` have handlers so far, and each feature issue fills its own (3.3). Every error goes through `errorHandler` (3.3). `middleware/auth.js` provides `requireLogin` and `requireRole` (3.4).
### 2.3 UI routes

| Path | Access | Page |
|---|---|---|
| `/` | public | redirects to `/login` |
| `/login` | public | `LoginPage`: role dropdown (Staff, Volunteer, Household, Donor), email, and the server's error message on failure. A signed-in user is sent on to their home page. |
| `/staff`, `/volunteer`, `/household`, `/donor` | that role | `HomePage`: "Signed in as Jordan Lee (staff)" |
| `/staff/hampers`, `/volunteer/hampers` | staff, volunteer | `pages/staff/HampersPage.jsx`: build-hamper form (with supervising staff picker for volunteers) and hampers table with packing-list links (nav label "Hampers") |
| `/staff/hampers/:id`, `/volunteer/hampers/:id` | staff, volunteer | `pages/staff/HamperDetailPage.jsx`: hamper summary and packing list |
| `/household/hampers` | household | `pages/household/HampersPage.jsx`: signed-in household's hampers with pickup/delivery status (nav label "My hampers") |
| `/staff/volunteers` | staff | `pages/staff/VolunteersPage.jsx`: register-volunteer form and volunteers table with an add-skill input per row (nav label "Volunteers") |
| `/staff/shifts` | staff | `pages/staff/ShiftsPage.jsx`: create-shift form and shifts table with supervisor and signed-up volunteers (nav label "Shifts") |
| `/volunteer/shifts` | volunteer | `pages/volunteer/ShiftsPage.jsx`: shifts table with a "Sign up" button, or "Signed up", per shift (nav label "Shifts") |
| `/staff/households` | staff | `pages/staff/HouseholdsPage.jsx`: registry table with `Duplicate_Flag` shown as Yes/No and a register-household form (nav label "Households") |
| `/staff/households/:id` | staff | `pages/staff/HouseholdDetailPage.jsx`: household details, assigned dietary needs with Remove buttons, and an add dropdown listing only needs not yet assigned |
| `/household/contact` | household | `pages/household/ContactPage.jsx`: contact form prefilled from `/api/households/me` (nav label "Contact info") |
| `/staff/fulfillments` | staff | `pages/staff/FulfillmentsPage.jsx`: "Schedule pickup" form (proxy name shown only for Proxy), "Schedule delivery" form (one driver dropdown of staff and volunteers), and the attempts table with Succeeded / Failed buttons (plus an arrival time for deliveries) on scheduled attempts (nav label "Fulfillments") |
| `/volunteer/deliveries` | volunteer | `pages/volunteer/DeliveriesPage.jsx`: the volunteer's deliveries with addresses, and Succeeded / Failed buttons with an arrival time on scheduled ones (nav label "My deliveries") |
| `/staff/donations` | staff | `pages/staff/DonationsPage.jsx`: donations list, record-donation form (an amount field for Funds and Mixed, date defaults to today) and add-donor form that reloads the donor dropdown (nav label "Donations") |
| `/staff/donations/:id` | staff | `pages/staff/DonationDetailPage.jsx`: the donation's inventory lots and an add-inventory-lot form |
| `/staff/inventory` | staff | `pages/staff/InventoryPage.jsx`: low stock, lots expiring in the next 7 days, and all lots with a status dropdown that saves on change (nav label "Inventory") |
| `/donor/donations` | donor | `pages/donor/DonationsPage.jsx`: the signed-in donor's donations, each row linking to its lots (nav label "My donations") |
| `/donor/donations/:id` | donor | `pages/donor/DonationDetailPage.jsx`: the donation's inventory lots |
| `/donor/contact` | donor | `pages/donor/ContactPage.jsx`: email and phone form prefilled from `/api/donors/me` (nav label "Contact info") |
| `/staff/reports` | staff | `pages/staff/ReportsPage.jsx`: donations, inventory and deliveries report tables (nav label "Reports") |
| any other path | public | `NotFoundPage` |

Every page renders inside `Layout` (`src/components/Layout.jsx`): a header with the app name, which links to `/`. When someone is signed in, the header also shows their role's pages that have a `label` and a Sign out button. A role's URLs redirect to `/login` when signed out and to the user's own home page when signed in as another role (`RequireRole`).

### 2.4 Tooling & CI

- Client: `npm run lint` and `npm run build` pass on `main`.
- The Vite starter content is gone, and `main.jsx`, `vite.config.js` and `eslint.config.js` follow `.prettierrc.json` (#4).
- Server: `npm test` runs `test/*.test.js` with `node:test`, one file at a time: `health`, `errors` and `validate` (#3), `auth` (#5), `lookups` (#6), `households` (#7), `donations` (#8), `inventory` (#9), `hampers` (#10), `fulfillments` (#11), `volunteers` and `shifts` (#12), `reports` (#13). A passing run then rebuilds the seed database.
- `npm run db:reset` rebuilds the local database through the `mysql` command-line client (#3).
- CI (`.github/workflows/ci.yml`) runs on every pull request and every push to `main` (#3):
  - `server` job: a `mysql:26.10` service container, `db/00_create_database.sql`, a CI-only `fft_app@'%'` user (connections through the service's port mapping come from the Docker bridge address, which the `localhost` and `127.0.0.1` accounts do not match), then `npm ci` and `npm test`.
  - `client` job: `npm ci`, `npm run lint`, `npm run build`.
- `server/node_modules` is no longer tracked; install with `npm ci` (#1).
- Shared formatting in `.prettierrc.json` (Markdown and lockfiles excluded by `.prettierignore`); PR template in `.github/pull_request_template.md` (#1).

### 2.5 Known gaps

Verified against MySQL 26.10 on 2026-12-12. Each row names the issue that resolves it, or is marked informational.

| Gap | Resolved by |
|---|---|
| Seed lot (1,1) passed its expiry date on 2026-12-01 but stays `Available` until the nightly event runs; `sp_build_hamper` already skips it by date | informational |

---

## 3. Architectural invariants & shared contracts

These rules let three people work in parallel without producing three styles. A rule changes only through an issue that says so, and that PR updates this section.

### 3.1 Where logic lives

Keep each layer as simple as the blueprint allows. This is a database course: the interesting logic is in MySQL, and Express and React stay thin.

1. **Business rules live in MySQL**, as CHECK constraints and stored procedures (3.2 lists where each one is enforced). Express and React never re-implement them.
2. **Express** checks who is signed in and their role, checks the request (required fields, ID format), then runs **one** SQL statement or `CALL` for each write. A read may join as many tables as it needs.
3. **A write that must touch more than one table is a stored procedure.** Express does not open transactions.
4. **React** renders data and forms. It never decides authorization; hiding a button is a convenience, and the server is the authority.

### 3.2 Database conventions

- **Names.** Tables are `UPPER_SNAKE` and singular. Columns are `Pascal_Snake` (`Contact_Name`). Surrogate keys are `<Entity>_ID INT AUTO_INCREMENT`. A foreign key keeps the name of the key it references; the only exception is `DELIVERY.Driver_Staff_ID` / `Driver_Volunteer_ID`.
- **Constraints.** `pk_<table>`, `fk_<child>_<parent>`, `chk_<rule>`. Foreign keys use `ON UPDATE CASCADE`, except `DELIVERY.Driver_Staff_ID` and `DELIVERY.Driver_Volunteer_ID`, which use `ON UPDATE RESTRICT` as in Report 3. Use `ON DELETE RESTRICT` for parents that carry history (donor, staff, household, hamper) and `ON DELETE CASCADE` only for rows the parent owns (junction tables, subclasses, weak entities).
- **Participation constraints** (relational model §4), and where each is enforced:

  | Rule | Enforced by |
  |---|---|
  | Total participation on the N side of a 1:N relationship | NOT NULL foreign keys |
  | A hamper contains at least one lot | `sp_build_hamper`. The app creates hampers only through it. |
  | Every fulfillment is exactly one of PICKUP or DELIVERY | `sp_create_pickup` / `sp_create_delivery`. The app creates attempts only through them. |
  | At most one successful attempt per hamper | `sp_record_pickup` / `sp_record_delivery` |
  | Every delivery has exactly one driver | `chk_one_driver` (and a SIGNAL in `sp_create_delivery`) |
  | Proxy_Name is filled only when Collector_Type is `Proxy` | `chk_proxy_name` |
  | A shift has at least one volunteer (marked tentative in the model) | Not enforced. Report 3 has staff create open shifts that volunteers then join. |

- **Procedures** are named `sp_<verb>_<noun>`, with parameters `p_` and locals `v_`. Events are named `ev_`. If an issue adds or changes a procedure, follow the existing template:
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
- **SIGNAL messages are user-facing.** The API returns them verbatim and the UI displays them, so they are short plain-English sentences with no table or column names.
- **The script is the source of truth and stays re-runnable.** There is no migration tool. `00_create_database.sql` runs once; `db/01_foodforthought.sql` rebuilds everything every time and must be loaded with the `mysql` command-line client (it uses `DELIMITER`). A new table needs its `CREATE TABLE` in dependency order and a `DROP TABLE IF EXISTS` line in the child-first drop list at the top. A new procedure needs a `DROP PROCEDURE IF EXISTS` line.
- **Status and type vocabularies** are plain `VARCHAR` values shared by every layer. Use exactly these spellings. `chk_lot_status`, `chk_fulfillment_status`, `chk_donation_type` and `chk_proxy_name` reject any other value, so the API does not re-check them.

  | Column | Values |
  |---|---|
  | `INVENTORY_LOT.Lot_Status` | `Available`, `Depleted`, `Expired` |
  | `FULFILLMENT.Status` | `Scheduled`, `Succeeded`, `Failed` |
  | `PICKUP.Collector_Type` | `Household`, `Proxy` |
  | `DONATION.Donation_Type` | `Food`, `Funds`, `Mixed` |
  | Session role (#5) | `staff`, `volunteer`, `household`, `donor` |

- **Seed data is a test fixture.** It must satisfy the enforced rules above: every hamper has a PACKED_FROM row, every fulfillment exactly one subclass row. Only append: add rows at the end of an `INSERT` and never reorder or delete existing rows, so existing IDs stay stable. The exception is correcting a fixture row that is invalid under an enforced rule, such as a PACKED_FROM row that does not satisfy the household's dietary needs; update that row in place, especially where the table has no surrogate key.

### 3.3 API conventions

- **Routing.** One router per resource in `server/src/routes/<resource>.js`, mounted at `/api/<resource>`. All eleven routers are mounted in `app.js` (`auth`, `lookups`, `households`, `donors`, `donations`, `inventory`, `hampers`, `fulfillments`, `volunteers`, `shifts`, `reports`). Feature issues add handlers to their own router and never edit the mount list in `app.js`. Register literal paths (`/me`, `/mine`) before parameter paths (`/:id`).
- **Access.** Every handler is wrapped in `requireLogin` or `requireRole(...)` from `middleware/auth.js`: signed out gives `401 Login required`, a role not in the list gives `403 Forbidden`. The only public endpoints are `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout` and `GET /api/auth/me`.
- **Identity comes from the session.** "My" data (my donations, my hampers, my deliveries, my contact info) uses `req.session.account.id`, never an ID from the body or the URL. The same goes for the staff member recorded on a donation, hamper or shift.
- **Requests.** JSON bodies with camelCase keys, e.g. `{ "householdId": 1, "scheduledDate": "2026-12-10" }`. Check them with the helpers in `validate.js`: `parseId` for IDs and `requireFields` for required fields. Allowed type values are left to the CHECK constraints; the record-pickup and record-delivery procedures validate their status argument before writing.
- **SQL.** Always `pool.query(sql, params)` with `?` placeholders; never interpolate values into SQL strings. List columns explicitly (no `SELECT *`). Give computed columns a `Pascal_Snake` alias in SQL (`COUNT(*) AS Item_Count`). Where Report 3 gives a function's query, use that query.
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
  | `POST` that inserts a row with a generated key | `201 { "<entity>Id": n }` from `insertId`, e.g. `{ "householdId": 3 }` |
  | `POST` that `CALL`s a procedure or inserts a composite-key row | `201 { "ok": true }` |
  | `PATCH` | `200 { "ok": true }`, or `404` when no row matched |
  | `DELETE` | `204` with an empty body |

- **Row shape.** Rows are returned with their MySQL column names unchanged (`Household_ID`, `Contact_Name`); there is no renaming layer in JS. When a response combines several result sets, the wrapper keys are camelCase and the values are raw rows: `{ "hamper": { "Hamper_ID": 3, ... }, "items": [ ... ] }`.
- **Wire types** (`db.js` sets `dateStrings: true`): `DATE` is `"2026-12-10"`, `TIME` is `"14:00:00"`, `DECIMAL` is a string (`"250.00"`), `BOOLEAN` is `0` or `1`. Never send `Date` objects or reformat dates on the server.
- **Errors** always have the shape `{ "error": "<message>" }`. Throw `new HttpError(status, message)` for request problems and let MySQL errors propagate. Express 5 forwards rejected promises to the central `errorHandler` in `errors.js`, so handlers need no try/catch.

  | Cause | MySQL errno | HTTP | `error` |
  |---|---|---|---|
  | `HttpError` thrown by a route | | its status | its message |
  | Malformed JSON body | | 400 | `Malformed JSON body` |
  | Procedure `SIGNAL SQLSTATE '45000'` | 1644 | 400 | the SIGNAL text |
  | CHECK failed, NULL in a NOT NULL column, bad date or number, value too long | 3819, 1048, 1292, 1366, 1406 | 400 | MySQL's message |
  | Referenced row does not exist | 1452 | 400 | `Referenced record does not exist` |
  | Duplicate key | 1062 | 409 | `Already exists` |
  | Row is still referenced | 1451 | 409 | `Record is in use and cannot be deleted` |
  | Unknown `/api/*` path | | 404 | `Not found` |
  | Anything else | | 500 | `Internal server error` (details are logged on the server only) |

### 3.4 Shared server modules

| Module | Exports | Introduced by |
|---|---|---|
| `src/db.js` | default `pool` (mysql2/promise) | existing |
| `src/app.js` | default `app`: the configured Express app; does not listen | #3 |
| `src/server.js` | starts `app` on `PORT` | #3 |
| `src/errors.js` | `HttpError`, `errorHandler`, `notFound` | #3 |
| `src/validate.js` | `parseId(value, label)` returns a positive integer from a string such as `'7'` or a number, or throws `HttpError(400, 'Invalid <label>')`; `requireFields(body, names)` throws `HttpError(400, 'Missing field: <name>')` for the first field that is absent, `null` or blank | #3 |
| `src/update.js` | `updateColumns(table, idColumn, id, columns, body, notFoundMessage)` updates only the allowed columns present in `body` and throws `HttpError(404, notFoundMessage)` when no row matches | #8 |
| `src/middleware/auth.js` | `requireLogin`, `requireRole(...roles)` | #5 |
| `scripts/db-reset.js` | `npm run db:reset`: pipes `db/01_foodforthought.sql` through the `mysql` CLI as `DB_ADMIN_USER` (password in `MYSQL_PWD`); exits 1 on any error | #3 |
| `test/helpers.js` | `startServer()` returns `{ baseUrl, close }`: `baseUrl` ends in `/api`, and `close()` stops the server and ends the MySQL pool. `resetDb()` runs `scripts/db-reset.js` (#3). `login(role, email)` signs in through the API and returns the `Cookie` header to send, e.g. `'connect.sid=s%3A...'` (#5) | #3, #5 |

**Session account.** Set at sign-in (#5), read everywhere else, and returned as-is by `GET /api/auth/me`. `id` is the primary key in the role's own table (`Staff_ID`, `Volunteer_ID`, `Household_ID` or `Donor_ID`), and `name` is that row's name column.

```js
req.session.account = { role: 'staff', id: 1, name: 'Jordan Lee' };
```

### 3.5 Client conventions

- **HTTP.** Every request goes through `src/api/client.js` (#4): `api.get(path)`, `api.post(path, body)`, `api.patch(path, body)`, `api.delete(path)`. Paths are relative to `/api` (`api.get('/households')`). The client sends and parses JSON, keeps the session cookie, and throws `ApiError` with `status` and `message` taken from `{ error }`. A `204` resolves to `null`. A response that is not JSON means the API could not be reached (Vite's proxy answers `502` when it is stopped) and throws `ApiError` with the message `The server is not responding`. Nothing else calls `fetch`.
- **Dropdowns.** A `<select>` of donors, volunteers, staff, households, food items, locations or dietary needs gets its options from `useApi('/lookups/<name>')` (2.2). Do not add another query for dropdown options; if a form needs a list that is not there, the issue must add it to `lookups.js`.
- **Loading data.** `useApi(path)` (#4) runs `api.get(path)` when the component mounts, when `path` changes and when `reload()` is called, and returns `{ data, error, loading, reload }`. During a reload `loading` is `true` and `data` still holds the previous result. Mutations call `api.*` in the event handler, then `reload()`.
- **Auth state.** `useAuth()` from `src/context/useAuth.js` returns `{ account, login, logout }`; `account` is the session account (3.4) or `null`. `AuthProvider` (`src/context/AuthContext.jsx`) wraps the app and renders nothing until `GET /api/auth/me` has answered. The hook lives in its own `.js` file because a `.jsx` file that exports anything besides components fails the client lint (`react-refresh/only-export-components`).
- **Routes.** URLs are `/login`, `/staff/...`, `/volunteer/...`, `/household/...` and `/donor/...`. `App.jsx` owns the layout and the role guards, and builds each role's section from `src/pages/portalRoutes.js`. Each role lists its pages in `src/pages/<role>/routes.jsx`, a plain array of `{ path, label, element }` whose `path` is relative to the role: `{ path: 'households', label: 'Households', element: <HouseholdsPage /> }` in `staff/routes.jsx` is `/staff/households`. The navigation bar shows the entries that have a `label`. Feature issues append to that array and do not edit `App.jsx`.
- **Files.** Components and pages are PascalCase `.jsx`, one component per file. Routed pages are named `<Name>Page.jsx` and live in their role's folder. A page that two roles share lives in the first role's folder and is listed in both roles' `routes.jsx`. Shared components go in `src/components/`. Non-component modules are camelCase `.js`.
- **Keep components plain.** Use function components with `useState` and `useApi`. Use ordinary HTML forms and tables, and no other state library. Write a form inline in its page unless two pages need it.
- **Errors in the UI.** Show `error.message` verbatim next to the form or table that failed; SIGNAL messages are written for users.
- **Display.** Show dates and times exactly as the API sends them. Use the vocabularies in 3.2 verbatim.
- **Styling.** `src/index.css` (#4) holds the base styles for layout, forms, tables, buttons and messages; feature issues do not edit it. Plain `<form>`, `<label>`, `<input>`, `<select>`, `<button>` and `<table>` elements are styled without classes. Messages are `<p className="error">` and `<p className="success">`. Page-specific styles go in a co-located `<Name>Page.css` imported by that page. No CSS frameworks or component libraries.

### 3.6 Testing contract

- Server tests use `node:test` and `node:assert/strict`, in `server/test/<resource>.test.js`. `npm test` runs every `test/*.test.js` **serially** (`--test-concurrency=1`) against your local `foodforthought` database, then rebuilds the seed data when the run passes. `helpers.js` is not a test file.
- **`npm test` wipes and reloads your local database** from `db/01_foodforthought.sql`. Do not keep data you care about in it.
- Every test file that uses the database calls `await resetDb()` and then `startServer()` in `before()`, and `close()` in `after()`; without `close()` the open MySQL connections keep the test file from finishing. Tests inside one file may build on each other in order; files never depend on each other.
- Drive the real HTTP API: `const { baseUrl, close } = await startServer()`, then ``fetch(`${baseUrl}/households`)``. Sign in with ``const cookie = await login('staff', 'jordan@fft.local')`` and send `{ headers: { Cookie: cookie } }`. Extra fixtures may be arranged with direct SQL through `pool`; assertions go through HTTP.
- What to test for each endpoint: one success case, plus each error the issue lists (SIGNAL messages, 404s, invalid values). For access control, test one endpoint per router: signed out gives 401 and a wrong role gives 403. The guards themselves are tested once, in #5.
- Assert on specific seed rows or on changes the test caused, never on total row counts (seed data only grows).
- Do not rely on seed dates being in the future. If a test needs unexpired or upcoming data, insert it inside the test relative to `CURDATE()`.
- The client has no automated tests. UI changes are verified by `npm run lint`, `npm run build` and the manual steps in the PR's "How to verify" section.

### 3.7 Code style

- Formatting follows `.prettierrc.json`: single quotes, semicolons, trailing commas, 2-space indent, 100 columns. Format only the files your issue touches. Markdown and lockfiles are excluded by `.prettierignore`, so editing one row of a table in this file never re-aligns the whole table.
- ES modules and `async`/`await` throughout; no callback APIs.
- Prefer the obvious version: no helper or abstraction until a second caller needs it.
- Comments explain *why*, not *what*. No commented-out code. No `TODO` without an issue number.
- No stray `console.log`. The only logging is the server's start-up line, the error handler and the result line of `npm run db:reset`.

### 3.8 Environment variables (`server/.env`)

| Variable | Purpose | Local value |
|---|---|---|
| `PORT` | API port | `3000` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_USER`, `DB_PASSWORD` | app account used by Express | `fft_app`, `change-me` |
| `DB_NAME` | database | `foodforthought` |
| `SESSION_SECRET` | signs the session cookie | any long random string |
| `DB_ADMIN_USER`, `DB_ADMIN_PASSWORD` | used only by `db:reset` and the tests; if missing, `db:reset` uses `root` and an empty password | `root`, empty |

`.env` is git-ignored. Never commit real secrets.

---

## 4. Code quality & PR standards

### 4.1 Claiming work

1. Pick an open issue labelled `ready`. Claim it only if every issue listed under **Blocked by** is closed.
2. Assign yourself and replace the `ready` label with `in-progress`.
3. Branch from an up-to-date `main` as `feat/<issue-number>-<short-slug>`, e.g. `feat/7-households`.
4. One issue per branch and per PR.

### 4.2 Scope discipline

- Touch only the files the issue calls for, plus `ARCHITECTURE.md`. If another file genuinely has to change, explain why in the PR.
- Build what the issue and the blueprint describe. No extra features, options or screens.
- No drive-by refactors, renames or reformatting of code you are not otherwise changing. Spotted a problem elsewhere? Open an issue.
- No dead code, commented-out code, placeholder components or speculative options "for later".
- No new dependencies unless the issue names them and says why. When it does, commit the resulting `package.json` and lockfile changes and nothing else in those files.
- Shared contracts in section 3 change only when the issue says so. List any such change under **Contract changes** in the PR.

### 4.3 Before opening a PR

Run the checks locally and make sure they pass:

```bash
cd server && npm test
```

```bash
cd client && npm run lint && npm run build
```

Then walk through your "How to verify" steps in the running app. There is no typecheck step (plain JavaScript).

### 4.4 Opening and merging the PR

1. Rebase on the latest `main` (`git fetch origin && git rebase origin/main`) and rerun the checks.
2. Use the issue title as the PR title. Start the body with `Closes #<number>` and fill in every section of the template.
3. Commit messages use the imperative mood with a subject of 72 characters or fewer, e.g. `Add household registry endpoints (#7)`.
4. CI must be green and one teammate must approve.
5. Squash-merge, then delete the branch.

### 4.5 After merging

Check the issues that list yours under **Blocked by**. Any issue whose blockers are now all closed gets the `ready` label.

### 4.6 Living doc rule (mandatory)

Every PR updates this file before it merges:

- **Section 2:** add what you built — tables and columns, procedures with their SIGNAL messages, endpoints (method, path, access, behaviour), UI routes, shared modules, seed changes — and update "Last updated by".
- **Section 2.5:** delete every known-gap row your PR resolves.
- **Section 3:** record any new or changed contract.

Reviewers check the doc against the diff; a PR that leaves it stale is not merged. Conflicts in this file are expected when PRs land close together; resolve them by keeping both sides' rows.
