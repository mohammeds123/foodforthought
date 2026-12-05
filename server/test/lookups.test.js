import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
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

function get(path, cookie) {
  return fetch(`${baseUrl}/lookups${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

// Each endpoint, the column it is ordered by, and one seed row (its keys are the exact columns).
const lookups = [
  ['/dietary-needs', 'Need_Name', { Need_Name: 'Halal', Need_Type: 'Religion' }],
  ['/food-items', 'Item_Name', { Item_ID: 2, Item_Name: 'Brown Rice 1kg', Food_Category: 'Grain' }],
  [
    '/locations',
    'Location_Name',
    { Location_ID: 1, Location_Name: 'Cooler A', Storage_Type: 'Cooler' },
  ],
  ['/donors', 'Donor_Name', { Donor_ID: 2, Donor_Name: 'Amina Khan' }],
  ['/volunteers', 'Volunteer_Name', { Volunteer_ID: 1, Volunteer_Name: 'Riley Chen' }],
  ['/staff', 'Staff_Name', { Staff_ID: 1, Staff_Name: 'Jordan Lee' }],
  ['/households', 'Contact_Name', { Household_ID: 1, Contact_Name: 'Taylor Nguyen' }],
];

for (const [path, nameColumn, seedRow] of lookups) {
  test(`GET /api/lookups${path} returns its columns, ordered by ${nameColumn}`, async () => {
    const res = await get(path, staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    for (const row of rows) assert.deepEqual(Object.keys(row), Object.keys(seedRow));
    assert.ok(
      rows.some((row) => isDeepStrictEqual(row, seedRow)),
      'seed row is missing',
    );

    const names = rows.map((row) => row[nameColumn]);
    assert.deepEqual(
      names,
      [...names].sort((a, b) => a.localeCompare(b)),
    );
  });
}

test('a volunteer can read staff and households', async () => {
  assert.equal((await get('/staff', volunteer)).status, 200);
  assert.equal((await get('/households', volunteer)).status, 200);
});

test('signed out is 401', async () => {
  const res = await get('/donors');
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'Login required' });
});

test('a volunteer is 403 on /donors', async () => {
  const res = await get('/donors', volunteer);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: 'Forbidden' });
});

test('a household is 403 on /staff', async () => {
  const res = await get('/staff', household);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: 'Forbidden' });
});
