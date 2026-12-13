import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer;
let household1;
let household2;
let builtHamperId;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer = await login('volunteer', 'riley@example.com');
  household1 = await login('household', 'taylor@example.com');
  household2 = await login('household', 'chris@example.com');
});

after(() => close());

function request(method, path, { cookie, body } = {}) {
  return fetch(`${baseUrl}/hampers${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('POST /api/hampers & GET /api/hampers', () => {
  test('seeded hampers contain only lots that satisfy their household needs', async () => {
    const first = await request('GET', '/1', { cookie: staff });
    assert.equal(first.status, 200);
    assert.deepEqual(
      (await first.json()).items.map((item) => item.Item_Name),
      ['Brown Rice 1kg'],
    );

    const second = await request('GET', '/2', { cookie: staff });
    assert.equal(second.status, 200);
    assert.deepEqual(
      (await second.json()).items.map((item) => item.Item_Name),
      ['Apple Juice 1L'],
    );
  });

  test('staff builds a hamper for household 1 (ignoring staffId in body)', async () => {
    const res = await request('POST', '/', {
      cookie: staff,
      body: { householdId: 1, staffId: 2 },
    });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    const listRes = await request('GET', '/', { cookie: staff });
    assert.equal(listRes.status, 200);
    const hampers = await listRes.json();
    assert.ok(hampers.length > 0);

    const newest = hampers[0];
    builtHamperId = newest.Hamper_ID;
    assert.equal(newest.Household_ID, 1);
    assert.equal(newest.Contact_Name, 'Taylor Nguyen');
    assert.equal(newest.Staff_Name, 'Jordan Lee');
    assert.equal(newest.Item_Count, 1);
  });

  test('packing list includes Brown Rice 1kg with Quantity_Taken 1', async () => {
    const res = await request('GET', `/${builtHamperId}`, { cookie: staff });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.hamper.Hamper_ID, builtHamperId);
    assert.equal(data.hamper.Contact_Name, 'Taylor Nguyen');
    assert.equal(data.hamper.Staff_Name, 'Jordan Lee');
    assert.ok(
      data.items.some((item) => item.Item_Name === 'Brown Rice 1kg' && item.Quantity_Taken === 1),
    );
  });

  test('building for household 2 fails when no eligible inventory exists', async () => {
    const res = await request('POST', '/', { cookie: staff, body: { householdId: 2 } });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'No eligible inventory available' });
  });

  test('building for unknown household 999 fails', async () => {
    const res = await request('POST', '/', { cookie: staff, body: { householdId: 999 } });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'household does not exist' });
  });

  test('volunteer builds a hamper with staffId 2 (Sam Patel)', async () => {
    const res = await request('POST', '/', {
      cookie: volunteer,
      body: { householdId: 1, staffId: 2 },
    });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    const listRes = await request('GET', '/', { cookie: volunteer });
    assert.equal(listRes.status, 200);
    const hampers = await listRes.json();
    assert.equal(hampers[0].Staff_Name, 'Sam Patel');
  });

  test('volunteer building without staffId fails with 400', async () => {
    const res = await request('POST', '/', { cookie: volunteer, body: { householdId: 1 } });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: staffId' });
  });

  test('unknown hamper returns 404', async () => {
    const res = await request('GET', '/999', { cookie: staff });
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Hamper not found' });
  });
});

describe('GET /api/hampers/mine', () => {
  test('household 1 sees hamper 1 (Pickup, Succeeded) and not hamper 2', async () => {
    const res = await request('GET', '/mine', { cookie: household1 });
    assert.equal(res.status, 200);
    const rows = await res.json();

    assert.ok(rows.every((row) => row.Hamper_ID !== 2));
    const seedHamper = rows.find((row) => row.Hamper_ID === 1);
    assert.deepEqual(seedHamper, {
      Hamper_ID: 1,
      Build_Date: '2026-11-10',
      Status: 'Succeeded',
      Scheduled_Date: '2026-11-16',
      Fulfillment_Type: 'Pickup',
      Pickup_Time: '14:00:00',
      Departure_Time: null,
      Arrival_Time: null,
    });

    const unfulfilled = rows.find((row) => row.Hamper_ID === builtHamperId);
    assert.ok(unfulfilled);
    assert.equal(unfulfilled.Status, null);
    assert.equal(unfulfilled.Fulfillment_Type, null);
  });

  test('household 2 sees hamper 2 (Delivery, Scheduled)', async () => {
    const res = await request('GET', '/mine', { cookie: household2 });
    assert.equal(res.status, 200);
    const rows = await res.json();

    assert.deepEqual(
      rows.find((row) => row.Hamper_ID === 2),
      {
        Hamper_ID: 2,
        Build_Date: '2026-11-11',
        Status: 'Scheduled',
        Scheduled_Date: '2026-11-17',
        Fulfillment_Type: 'Delivery',
        Pickup_Time: null,
        Departure_Time: '09:30:00',
        Arrival_Time: null,
      },
    );
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await request('GET', '/');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('household is 403 on POST /api/hampers', async () => {
    const res = await request('POST', '/', { cookie: household1, body: { householdId: 1 } });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
