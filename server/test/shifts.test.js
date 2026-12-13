import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer;
let household;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer = await login('volunteer', 'riley@example.com');
  household = await login('household', 'taylor@example.com');
});

after(() => close());

function get(cookie) {
  return fetch(`${baseUrl}/shifts`, { headers: cookie ? { Cookie: cookie } : {} });
}

function post(path, body, cookie) {
  return fetch(`${baseUrl}/shifts${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  });
}

async function findShift(shiftId, cookie) {
  const rows = await (await get(cookie)).json();
  return rows.find((row) => row.Shift_ID === shiftId);
}

describe('GET /api/shifts', () => {
  test('lists who signed up for each shift', async () => {
    const res = await get(staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    assert.deepEqual(
      rows.find((row) => row.Shift_ID === 1),
      {
        Shift_ID: 1,
        Shift_Date: '2026-11-14',
        Start_Time: '09:00:00',
        End_Time: '13:00:00',
        Duty: 'Warehouse sort',
        Staff_Name: 'Sam Patel',
        Volunteer_Names: 'Morgan Diaz, Riley Chen',
        Is_Signed_Up: 0,
      },
    );
  });

  test('a volunteer sees which shifts they have signed up for', async () => {
    assert.equal((await findShift(1, volunteer)).Is_Signed_Up, 1);
    assert.equal((await findShift(2, volunteer)).Is_Signed_Up, 0);
  });
});

describe('POST /api/shifts', () => {
  test('creating a shift is 201 and it is listed under the signed-in staff member', async () => {
    const res = await post(
      '',
      { shiftDate: '2026-12-20', startTime: '10:00', endTime: '14:00', duty: 'Food drive' },
      staff,
    );
    assert.equal(res.status, 201);
    const { shiftId } = await res.json();
    assert.ok(Number.isInteger(shiftId));

    assert.deepEqual(await findShift(shiftId, staff), {
      Shift_ID: shiftId,
      Shift_Date: '2026-12-20',
      Start_Time: '10:00:00',
      End_Time: '14:00:00',
      Duty: 'Food drive',
      Staff_Name: 'Jordan Lee',
      Volunteer_Names: null,
      Is_Signed_Up: 0,
    });
  });

  test('creating a shift without a date is 400', async () => {
    const res = await post('', { startTime: '10:00', endTime: '14:00', duty: 'Food drive' }, staff);
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: shiftDate' });
  });
});

describe('POST /api/shifts/:id/signup', () => {
  test('signing up for a shift is 201 and marks it signed up', async () => {
    const res = await post('/2/signup', undefined, volunteer);
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    const shift = await findShift(2, volunteer);
    assert.equal(shift.Is_Signed_Up, 1);
    assert.equal(shift.Volunteer_Names, 'Riley Chen');
  });

  test('signing up for the same shift again is 400', async () => {
    const res = await post('/2/signup', undefined, volunteer);
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Volunteer already assigned to this shift' });
  });

  test('signing up for an unknown shift is 400', async () => {
    const res = await post('/99999/signup', undefined, volunteer);
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Shift does not exist' });
  });
});

describe('access control', () => {
  test('a household is 403', async () => {
    const res = await get(household);
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });

  test('signed out is 401', async () => {
    const res = await get();
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });
});
