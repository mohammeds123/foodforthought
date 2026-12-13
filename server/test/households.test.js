import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import pool from '../src/db.js';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer;
let household1;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer = await login('volunteer', 'riley@example.com');
  household1 = await login('household', 'taylor@example.com');
});

after(() => close());

function request(method, path, { cookie, body } = {}) {
  return fetch(`${baseUrl}/households${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const today = new Date().toLocaleDateString('en-CA');

describe('household registry', () => {
  test('the staff list contains household 1', async () => {
    const res = await request('GET', '/', { cookie: staff });
    assert.equal(res.status, 200);
    const rows = await res.json();

    const household = rows.find((row) => row.Household_ID === 1);
    assert.deepEqual(household, {
      Household_ID: 1,
      Contact_Name: 'Taylor Nguyen',
      Phone: '4035550401',
      Email: 'taylor@example.com',
      City: 'Calgary',
      Household_Size: 4,
      Registration_Date: '2026-02-01',
      Duplicate_Flag: 0,
    });
  });

  test('registering with only a contact name fills in today', async () => {
    const res = await request('POST', '/', {
      cookie: staff,
      body: { contactName: 'Test Household' },
    });
    assert.equal(res.status, 201);
    const { householdId } = await res.json();
    assert.ok(Number.isInteger(householdId));

    const detailRes = await request('GET', `/${householdId}`, { cookie: staff });
    assert.equal(detailRes.status, 200);
    const household = await detailRes.json();
    assert.equal(household.Contact_Name, 'Test Household');
    assert.equal(household.Registration_Date, today);
    assert.equal(household.Duplicate_Flag, 0);
    assert.equal(household.Household_Size, null);
  });

  test('a missing contactName is 400', async () => {
    const res = await request('POST', '/', { cookie: staff, body: { city: 'Calgary' } });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: contactName' });
  });

  test('a household size of 0 is rejected by the CHECK constraint', async () => {
    const res = await request('POST', '/', {
      cookie: staff,
      body: { contactName: 'Zero Household', householdSize: 0 },
    });
    assert.equal(res.status, 400);
  });

  test('an unknown household is 404', async () => {
    const res = await request('GET', '/999', { cookie: staff });
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Household not found' });
  });
});

describe('dietary needs', () => {
  test('household 1 has Halal and Gluten-free', async () => {
    const res = await request('GET', '/1/needs', { cookie: staff });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), [
      { Need_Name: 'Gluten-free', Need_Type: 'Allergy' },
      { Need_Name: 'Halal', Need_Type: 'Religion' },
    ]);
  });

  test('adding Dairy-free is 201 and assigning it again is 409', async () => {
    const first = await request('POST', '/1/needs', {
      cookie: staff,
      body: { needName: 'Dairy-free' },
    });
    assert.equal(first.status, 201);
    assert.deepEqual(await first.json(), { ok: true });

    const duplicate = await request('POST', '/1/needs', {
      cookie: staff,
      body: { needName: 'Dairy-free' },
    });
    assert.equal(duplicate.status, 409);
    assert.deepEqual(await duplicate.json(), { error: 'Already exists' });
  });

  test('an unknown need is 400', async () => {
    const res = await request('POST', '/1/needs', {
      cookie: staff,
      body: { needName: 'Banana' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Referenced record does not exist' });
  });

  test('an unknown household is 400', async () => {
    const res = await request('POST', '/999/needs', {
      cookie: staff,
      body: { needName: 'Halal' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Referenced record does not exist' });
  });

  test('removing an assigned need is 204, then 404', async () => {
    const first = await request('DELETE', '/1/needs/Dairy-free', { cookie: staff });
    assert.equal(first.status, 204);

    const second = await request('DELETE', '/1/needs/Dairy-free', { cookie: staff });
    assert.equal(second.status, 404);
    assert.deepEqual(await second.json(), { error: 'Dietary need not assigned' });
  });
});

describe('household contact info', () => {
  test('household 1 sees Taylor Nguyen details', async () => {
    const res = await request('GET', '/me', { cookie: household1 });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      Contact_Name: 'Taylor Nguyen',
      Phone: '4035550401',
      Email: 'taylor@example.com',
      Street: '12 Centre St',
      City: 'Calgary',
      Postal_Code: 'T2E2R2',
    });
  });

  test('PATCH /me changes the phone and ignores contactName', async () => {
    const res = await request('PATCH', '/me', {
      cookie: household1,
      body: { phone: '4035559999', contactName: 'Someone Else' },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });

    const me = await (await request('GET', '/me', { cookie: household1 })).json();
    assert.equal(me.Phone, '4035559999');
    assert.equal(me.Contact_Name, 'Taylor Nguyen');
  });

  test('PATCH /me with no editable fields leaves the row alone', async () => {
    const res = await request('PATCH', '/me', { cookie: household1, body: {} });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  test('GET and PATCH /me answer 404 when the household row is gone', async () => {
    const added = await request('POST', '/', {
      cookie: staff,
      body: { contactName: 'Gone Household', email: 'gone-household@example.com' },
    });
    assert.equal(added.status, 201);
    const { householdId } = await added.json();
    const gone = await login('household', 'gone-household@example.com');

    await pool.query('DELETE FROM HOUSEHOLD WHERE Household_ID = ?', [householdId]);

    const getRes = await request('GET', '/me', { cookie: gone });
    assert.equal(getRes.status, 404);
    assert.deepEqual(await getRes.json(), { error: 'Household not found' });

    const patchRes = await request('PATCH', '/me', { cookie: gone, body: {} });
    assert.equal(patchRes.status, 404);
    assert.deepEqual(await patchRes.json(), { error: 'Household not found' });
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await request('GET', '/');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('a volunteer is 403 on GET /api/households', async () => {
    const res = await request('GET', '/', { cookie: volunteer });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
