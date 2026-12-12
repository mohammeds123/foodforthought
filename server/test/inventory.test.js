import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import pool from '../src/db.js';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer = await login('volunteer', 'riley@example.com');
});

after(() => close());

function request(method, path, { cookie, body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

// The database's date, so the 7-day window does not depend on the Node timezone.
async function dateInDays(days) {
  const [rows] = await pool.query('SELECT CURDATE() + INTERVAL ? DAY AS Expiry_Date', [days]);
  return rows[0].Expiry_Date;
}

describe('low stock', () => {
  test('is empty for the seed', async () => {
    const res = await request('GET', '/inventory/low-stock', { cookie: staff });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), []);
  });

  test('Brown Rice appears when its threshold is raised above stock', async () => {
    await pool.query('UPDATE FOOD_ITEM SET Low_Stock_Threshold = 100 WHERE Item_ID = 2');

    const res = await request('GET', '/inventory/low-stock', { cookie: staff });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), [
      {
        Item_ID: 2,
        Item_Name: 'Brown Rice 1kg',
        Food_Category: 'Grain',
        Low_Stock_Threshold: 100,
        Quantity_On_Hand: '40',
      },
    ]);
  });
});

describe('all lots', () => {
  test('lot (1,2) is listed with its item and location, and undated lots come last', async () => {
    const [donation] = await pool.query(
      `INSERT INTO DONATION (Date_Received, Donation_Type, Donor_ID, Staff_ID)
       VALUES (CURDATE(), 'Food', 1, 1)`,
    );
    await pool.query(
      `INSERT INTO INVENTORY_LOT
         (Donation_ID, Lot_Line_No, Quantity_On_Hand, Expiry_Date, Lot_Status, Item_ID, Location_ID)
       VALUES (?, 1, 1, NULL, 'Available', 3, 2)`,
      [donation.insertId],
    );

    const res = await request('GET', '/inventory/lots', { cookie: staff });
    assert.equal(res.status, 200);
    const lots = await res.json();
    assert.deepEqual(
      lots.find((lot) => lot.Donation_ID === 1 && lot.Lot_Line_No === 2),
      {
        Donation_ID: 1,
        Lot_Line_No: 2,
        Item_Name: 'Brown Rice 1kg',
        Food_Category: 'Grain',
        Location_Name: 'Dry Shelf 1',
        Quantity_On_Hand: 40,
        Expiry_Date: '2027-06-01',
        Lot_Status: 'Available',
      },
    );
    assert.equal(lots.at(-1).Donation_ID, donation.insertId);
    assert.equal(lots.at(-1).Expiry_Date, null);
  });
});

describe('expiring soon', () => {
  let donationId;
  let soonExpiry;
  let laterExpiry;

  before(async () => {
    soonExpiry = await dateInDays(3);
    laterExpiry = await dateInDays(30);

    const [result] = await pool.query(
      `INSERT INTO DONATION (Date_Received, Donation_Type, Donor_ID, Staff_ID)
       VALUES (CURDATE(), 'Food', 1, 1)`,
    );
    donationId = result.insertId;

    await pool.query(
      `INSERT INTO INVENTORY_LOT
         (Donation_ID, Lot_Line_No, Quantity_On_Hand, Expiry_Date, Lot_Status, Item_ID, Location_ID)
       VALUES (?, 1, 5, ?, 'Available', 3, 2), (?, 2, 5, ?, 'Available', 3, 2)`,
      [donationId, soonExpiry, donationId, laterExpiry],
    );
  });

  test('a lot expiring in 3 days is listed and one expiring in 30 days is not', async () => {
    const res = await request('GET', '/inventory/expiring', { cookie: staff });
    assert.equal(res.status, 200);
    const lots = await res.json();
    assert.deepEqual(
      lots.find((lot) => lot.Donation_ID === donationId && lot.Lot_Line_No === 1),
      {
        Donation_ID: donationId,
        Lot_Line_No: 1,
        Item_Name: 'Canned Beans',
        Food_Category: 'Protein',
        Location_Name: 'Dry Shelf 1',
        Quantity_On_Hand: 5,
        Expiry_Date: soonExpiry,
        Lot_Status: 'Available',
      },
    );
    assert.ok(!lots.some((lot) => lot.Donation_ID === donationId && lot.Lot_Line_No === 2));
  });
});

describe('updating lot status', () => {
  test('an unknown status is rejected by the CHECK constraint', async () => {
    const res = await request('PATCH', '/inventory/lots/1/3', {
      cookie: staff,
      body: { lotStatus: 'Banana' },
    });
    assert.equal(res.status, 400);

    const missing = await request('PATCH', '/inventory/lots/1/3', {
      cookie: staff,
      body: {},
    });
    assert.equal(missing.status, 400);
    assert.deepEqual(await missing.json(), { error: 'Missing field: lotStatus' });
  });

  test('an unknown lot is 404', async () => {
    const res = await request('PATCH', '/inventory/lots/999/1', {
      cookie: staff,
      body: { lotStatus: 'Available' },
    });
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Lot not found' });
  });

  test('marking lot (1,2) Expired drops Brown Rice to 0', async () => {
    const patch = await request('PATCH', '/inventory/lots/1/2', {
      cookie: staff,
      body: { lotStatus: 'Expired' },
    });
    assert.equal(patch.status, 200);
    assert.deepEqual(await patch.json(), { ok: true });

    const res = await request('GET', '/inventory/low-stock', { cookie: staff });
    assert.equal(res.status, 200);
    assert.deepEqual(
      (await res.json()).find((row) => row.Item_ID === 2),
      {
        Item_ID: 2,
        Item_Name: 'Brown Rice 1kg',
        Food_Category: 'Grain',
        Low_Stock_Threshold: 100,
        Quantity_On_Hand: '0',
      },
    );

    const again = await request('PATCH', '/inventory/lots/1/2', {
      cookie: staff,
      body: { lotStatus: 'Expired' },
    });
    assert.equal(again.status, 200);
    assert.deepEqual(await again.json(), { ok: true });
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await request('GET', '/inventory/lots');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('a volunteer is 403', async () => {
    const res = await request('GET', '/inventory/lots', { cookie: volunteer });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
