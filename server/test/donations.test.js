import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import pool from '../src/db.js';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer;
let donor1;
let donor2;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer = await login('volunteer', 'riley@example.com');
  donor1 = await login('donor', 'give@example.org');
  donor2 = await login('donor', 'amina@example.com');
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

const today = new Date().toLocaleDateString('en-CA');

function dateInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA');
}

describe('donor registry', () => {
  test('adding a donor returns its ID and it appears in the donor lookup', async () => {
    const res = await request('POST', '/donors', {
      cookie: staff,
      body: { donorName: 'Fresh Start Grocery', donorType: 'Organization' },
    });
    assert.equal(res.status, 201);
    const { donorId } = await res.json();
    assert.ok(Number.isInteger(donorId));

    const lookup = await request('GET', '/lookups/donors', { cookie: staff });
    assert.equal(lookup.status, 200);
    const rows = await lookup.json();
    assert.ok(
      rows.some((row) => row.Donor_ID === donorId && row.Donor_Name === 'Fresh Start Grocery'),
    );
  });

  test('a missing donorName is 400', async () => {
    const res = await request('POST', '/donors', {
      cookie: staff,
      body: { donorType: 'Individual' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: donorName' });
  });

  test('donor 1 sees its own contact details', async () => {
    const res = await request('GET', '/donors/me', { cookie: donor1 });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      Donor_Name: 'Calgary Food Bank Partner',
      Donor_Type: 'Organization',
      Email: 'give@example.org',
      Phone: '4035550101',
    });
  });

  test('PATCH /me changes the phone and ignores donorName', async () => {
    const res = await request('PATCH', '/donors/me', {
      cookie: donor1,
      body: { phone: '4035559999', donorName: 'Someone Else' },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });

    const me = await (await request('GET', '/donors/me', { cookie: donor1 })).json();
    assert.equal(me.Phone, '4035559999');
    assert.equal(me.Donor_Name, 'Calgary Food Bank Partner');
  });

  test('GET and PATCH /donors/me answer 404 when the donor row is gone', async () => {
    const added = await request('POST', '/donors', {
      cookie: staff,
      body: { donorName: 'Gone Donor', email: 'gone@example.com' },
    });
    assert.equal(added.status, 201);
    const { donorId } = await added.json();
    const gone = await login('donor', 'gone@example.com');

    await pool.query('DELETE FROM DONOR WHERE Donor_ID = ?', [donorId]);

    const getRes = await request('GET', '/donors/me', { cookie: gone });
    assert.equal(getRes.status, 404);
    assert.deepEqual(await getRes.json(), { error: 'Donor not found' });

    const patchRes = await request('PATCH', '/donors/me', {
      cookie: gone,
      body: { phone: '4035550001' },
    });
    assert.equal(patchRes.status, 404);
    assert.deepEqual(await patchRes.json(), { error: 'Donor not found' });
  });
});

describe('recording donations', () => {
  test('a Food donation is first and recorded by the signed-in staff member', async () => {
    const res = await request('POST', '/donations', {
      cookie: staff,
      body: { donorId: 1, donationType: 'Food' },
    });
    assert.equal(res.status, 201);
    const { donationId } = await res.json();
    assert.ok(Number.isInteger(donationId));

    const list = await (await request('GET', '/donations', { cookie: staff })).json();
    assert.deepEqual(list[0], {
      Donation_ID: donationId,
      Date_Received: today,
      Donation_Type: 'Food',
      Fund_Amount: null,
      Donor_Name: 'Calgary Food Bank Partner',
      Staff_Name: 'Jordan Lee',
      Lot_Count: 0,
    });
  });

  test('a Funds donation of 50 is stored as "50.00" and defaults to today', async () => {
    const res = await request('POST', '/donations', {
      cookie: staff,
      body: { donorId: 2, donationType: 'Funds', fundAmount: 50 },
    });
    assert.equal(res.status, 201);
    const { donationId } = await res.json();

    const list = await (await request('GET', '/donations', { cookie: staff })).json();
    const row = list.find((donation) => donation.Donation_ID === donationId);
    assert.equal(row.Date_Received, today);
    assert.equal(row.Donation_Type, 'Funds');
    assert.equal(row.Fund_Amount, '50.00');
    assert.equal(row.Donor_Name, 'Amina Khan');
  });

  test('a donation type of Banana is rejected by the CHECK constraint', async () => {
    const res = await request('POST', '/donations', {
      cookie: staff,
      body: { donorId: 1, donationType: 'Banana' },
    });
    assert.equal(res.status, 400);
  });

  test('a negative fund amount is rejected by the CHECK constraint', async () => {
    const res = await request('POST', '/donations', {
      cookie: staff,
      body: { donorId: 2, donationType: 'Funds', fundAmount: -1 },
    });
    assert.equal(res.status, 400);
  });
});

describe('inventory lots', () => {
  let donationId;

  before(async () => {
    const res = await request('POST', '/donations', {
      cookie: staff,
      body: { donorId: 1, donationType: 'Food', dateReceived: '2026-12-05' },
    });
    assert.equal(res.status, 201);
    ({ donationId } = await res.json());
  });

  test('two lots added to a donation become lines 1 and 2 and it has 2 lots', async () => {
    const firstExpiry = dateInDays(30);
    const secondExpiry = dateInDays(60);

    const first = await request('POST', `/donations/${donationId}/lots`, {
      cookie: staff,
      body: { itemId: 1, locationId: 1, quantity: 7, expiryDate: firstExpiry },
    });
    assert.equal(first.status, 201);
    assert.deepEqual(await first.json(), { ok: true });

    const second = await request('POST', `/donations/${donationId}/lots`, {
      cookie: staff,
      body: { itemId: 2, locationId: 2, quantity: 9, expiryDate: secondExpiry },
    });
    assert.equal(second.status, 201);

    const lotsRes = await request('GET', `/donations/${donationId}/lots`, { cookie: staff });
    assert.equal(lotsRes.status, 200);
    assert.deepEqual(await lotsRes.json(), [
      {
        Lot_Line_No: 1,
        Item_Name: '2% Milk 2L',
        Food_Category: 'Dairy',
        Location_Name: 'Cooler A',
        Quantity_On_Hand: 7,
        Expiry_Date: firstExpiry,
        Lot_Status: 'Available',
      },
      {
        Lot_Line_No: 2,
        Item_Name: 'Brown Rice 1kg',
        Food_Category: 'Grain',
        Location_Name: 'Dry Shelf 1',
        Quantity_On_Hand: 9,
        Expiry_Date: secondExpiry,
        Lot_Status: 'Available',
      },
    ]);

    const list = await (await request('GET', '/donations', { cookie: staff })).json();
    assert.equal(list.find((donation) => donation.Donation_ID === donationId).Lot_Count, 2);
  });

  test('a negative quantity is rejected by the CHECK constraint', async () => {
    const res = await request('POST', `/donations/${donationId}/lots`, {
      cookie: staff,
      body: { itemId: 1, locationId: 1, quantity: -1, expiryDate: '2027-03-01' },
    });
    assert.equal(res.status, 400);
  });

  test('an unknown food item is 400', async () => {
    const res = await request('POST', `/donations/${donationId}/lots`, {
      cookie: staff,
      body: { itemId: 999, locationId: 1, quantity: 1, expiryDate: '2027-03-01' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Referenced record does not exist' });
  });

  test('an unknown donation is 400 when adding and 404 when reading lots', async () => {
    const addRes = await request('POST', '/donations/999/lots', {
      cookie: staff,
      body: { itemId: 1, locationId: 1, quantity: 1, expiryDate: '2027-03-01' },
    });
    assert.equal(addRes.status, 400);
    assert.deepEqual(await addRes.json(), { error: 'Referenced record does not exist' });

    const readRes = await request('GET', '/donations/999/lots', { cookie: staff });
    assert.equal(readRes.status, 404);
    assert.deepEqual(await readRes.json(), { error: 'Donation not found' });
  });
});

describe('donor views', () => {
  test("donor 1's donations contain donation 1 and not donation 2", async () => {
    const res = await request('GET', '/donations/mine', { cookie: donor1 });
    assert.equal(res.status, 200);
    const mine = await res.json();
    assert.deepEqual(
      mine.find((donation) => donation.Donation_ID === 1),
      {
        Donation_ID: 1,
        Date_Received: '2026-10-01',
        Donation_Type: 'Food',
        Fund_Amount: null,
      },
    );
    assert.ok(mine.every((donation) => donation.Donation_ID !== 2));
  });

  test("donor 2's donations contain donation 2 with Fund_Amount 250.00", async () => {
    const res = await request('GET', '/donations/mine', { cookie: donor2 });
    assert.equal(res.status, 200);
    const mine = await res.json();
    assert.deepEqual(
      mine.find((donation) => donation.Donation_ID === 2),
      {
        Donation_ID: 2,
        Date_Received: '2026-10-15',
        Donation_Type: 'Funds',
        Fund_Amount: '250.00',
      },
    );
  });

  test('donor 1 sees the three lots of donation 1', async () => {
    const res = await request('GET', '/donations/1/lots', { cookie: donor1 });
    assert.equal(res.status, 200);
    const lots = await res.json();
    assert.deepEqual(
      lots.map((row) => row.Lot_Line_No),
      [1, 2, 3],
    );
    assert.deepEqual(
      lots.map((row) => row.Item_Name),
      ['2% Milk 2L', 'Brown Rice 1kg', 'Canned Beans'],
    );
    assert.equal(lots[0].Location_Name, 'Cooler A');
    assert.equal(lots[0].Quantity_On_Hand, 23);
  });

  test("donor 1 gets 404 for another donor's donation", async () => {
    const res = await request('GET', '/donations/2/lots', { cookie: donor1 });
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Donation not found' });
  });
});

describe('access control', () => {
  test('signed out is 401 on both routers', async () => {
    const donors = await request('POST', '/donors', { body: { donorName: 'No Session' } });
    assert.equal(donors.status, 401);
    assert.deepEqual(await donors.json(), { error: 'Login required' });

    const donations = await request('GET', '/donations');
    assert.equal(donations.status, 401);
    assert.deepEqual(await donations.json(), { error: 'Login required' });
  });

  test('a volunteer is 403 on POST /api/donations', async () => {
    const res = await request('POST', '/donations', {
      cookie: volunteer,
      body: { donorId: 1, donationType: 'Food' },
    });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });

  test('a volunteer is 403 on POST /api/donors', async () => {
    const res = await request('POST', '/donors', {
      cookie: volunteer,
      body: { donorName: 'No Role' },
    });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
