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
  return fetch(`${baseUrl}/reports${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

describe('GET /api/reports/donations', () => {
  test('has a 2026-10 Funds row with the total of its fund amounts', async () => {
    const res = await get('/donations', staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    assert.deepEqual(
      rows.find((row) => row.Month === '2026-10' && row.Donation_Type === 'Funds'),
      { Month: '2026-10', Donation_Type: 'Funds', Donation_Count: 1, Total_Funds: '250.00' },
    );
  });
});

describe('GET /api/reports/inventory', () => {
  test('shows the stock available for each food item', async () => {
    const res = await get('/inventory', staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    const rice = rows.find((row) => row.Item_Name === 'Brown Rice 1kg');
    assert.equal(rice.Quantity_Available, 40);
    assert.equal(rice.Lot_Count, 1);
  });
});

describe('GET /api/reports/deliveries', () => {
  test('counts attempts per fulfillment type and status', async () => {
    const res = await get('/deliveries', staff);
    assert.equal(res.status, 200);
    const rows = await res.json();

    const find = (type, status) =>
      rows.find((row) => row.Fulfillment_Type === type && row.Status === status);
    assert.ok(find('Pickup', 'Succeeded'));
    assert.ok(find('Delivery', 'Scheduled'));
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await get('/donations');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('a volunteer is 403', async () => {
    const res = await get('/donations', volunteer);
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
