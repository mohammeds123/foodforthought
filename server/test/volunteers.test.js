import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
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

function get(path, cookie) {
  return fetch(`${baseUrl}/volunteers${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

function post(path, body, cookie) {
  return fetch(`${baseUrl}/volunteers${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  });
}

async function findVolunteer(volunteerId) {
  const rows = await (await get('', staff)).json();
  return rows.find((row) => row.Volunteer_ID === volunteerId);
}

describe('GET /api/volunteers', () => {
  test('lists each volunteer with their skills', async () => {
    const res = await get('', staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    assert.deepEqual(
      rows.find((row) => row.Volunteer_ID === 1),
      {
        Volunteer_ID: 1,
        Volunteer_Name: 'Riley Chen',
        Start_Date: '2026-01-15',
        Email: 'riley@example.com',
        Phone: '4035550301',
        Skills: 'Driving, Sorting',
      },
    );
  });
});

describe('POST /api/volunteers', () => {
  test('registering a volunteer is 201 and they are listed with no skills', async () => {
    const res = await post(
      '',
      {
        volunteerName: 'Casey Brooks',
        startDate: '2026-12-01',
        email: 'casey@example.com',
        phone: '4035550303',
      },
      staff,
    );
    assert.equal(res.status, 201);
    const { volunteerId } = await res.json();
    assert.ok(Number.isInteger(volunteerId));

    assert.deepEqual(await findVolunteer(volunteerId), {
      Volunteer_ID: volunteerId,
      Volunteer_Name: 'Casey Brooks',
      Start_Date: '2026-12-01',
      Email: 'casey@example.com',
      Phone: '4035550303',
      Skills: null,
    });
  });

  test('registering without a name is 400', async () => {
    const res = await post('', { email: 'noname@example.com' }, staff);
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: volunteerName' });
  });
});

describe('POST /api/volunteers/:id/skills', () => {
  test('adding a skill is 201 and stores it trimmed', async () => {
    const res = await post('/1/skills', { skill: '  First aid  ' }, staff);
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    assert.equal((await findVolunteer(1)).Skills, 'Driving, First aid, Sorting');
  });

  test('adding a skill the volunteer already has is 409', async () => {
    const res = await post('/1/skills', { skill: 'Driving' }, staff);
    assert.equal(res.status, 409);
    assert.deepEqual(await res.json(), { error: 'Already exists' });
  });

  test('a skill longer than 50 characters is 400', async () => {
    const res = await post('/1/skills', { skill: 'x'.repeat(51) }, staff);
    assert.equal(res.status, 400);
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await get('');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('a volunteer is 403', async () => {
    const res = await get('', volunteer);
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
