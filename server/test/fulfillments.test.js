import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;
let staff;
let volunteer1;
let volunteer2;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
  staff = await login('staff', 'jordan@fft.local');
  volunteer1 = await login('volunteer', 'riley@example.com');
  volunteer2 = await login('volunteer', 'morgan@example.com');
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

// Newest attempt of one type for one hamper, as staff sees it.
async function latestAttempt(hamperId, type) {
  const res = await request('GET', '/fulfillments', { cookie: staff });
  assert.equal(res.status, 200);
  const rows = await res.json();
  return rows
    .filter((row) => row.Hamper_ID === hamperId && row.Fulfillment_Type === type)
    .sort((a, b) => b.Fulfillment_ID - a.Fulfillment_ID)[0];
}

async function myDeliveries(cookie) {
  const res = await request('GET', '/fulfillments/mine', { cookie });
  assert.equal(res.status, 200);
  return res.json();
}

describe('pickups', () => {
  let hamperId;
  let pickupId;

  before(async () => {
    const res = await request('POST', '/hampers', { cookie: staff, body: { householdId: 1 } });
    assert.equal(res.status, 201);
    const hampers = await (await request('GET', '/hampers', { cookie: staff })).json();
    hamperId = hampers[0].Hamper_ID;
  });

  test('a household pickup is scheduled and listed', async () => {
    const res = await request('POST', '/fulfillments/pickup', {
      cookie: staff,
      body: {
        hamperId,
        scheduledDate: '2027-01-05',
        pickupTime: '10:00:00',
        collectorType: 'Household',
      },
    });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    const pickup = await latestAttempt(hamperId, 'Pickup');
    pickupId = pickup.Fulfillment_ID;
    assert.deepEqual(pickup, {
      Fulfillment_ID: pickupId,
      Fulfillment_Type: 'Pickup',
      Status: 'Scheduled',
      Scheduled_Date: '2027-01-05',
      Hamper_ID: hamperId,
      Contact_Name: 'Taylor Nguyen',
      Pickup_Time: '10:00:00',
      Collector_Type: 'Household',
      Proxy_Name: null,
      Departure_Time: null,
      Arrival_Time: null,
      Driver_Name: null,
    });
  });

  test('a proxy pickup without a name is rejected', async () => {
    const res = await request('POST', '/fulfillments/pickup', {
      cookie: staff,
      body: {
        hamperId,
        scheduledDate: '2027-01-05',
        pickupTime: '10:00:00',
        collectorType: 'Proxy',
      },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "Check constraint 'chk_proxy_name' is violated." });
  });

  test('a pickup for an unknown hamper is rejected', async () => {
    const res = await request('POST', '/fulfillments/pickup', {
      cookie: staff,
      body: {
        hamperId: 999,
        scheduledDate: '2027-01-05',
        pickupTime: '10:00:00',
        collectorType: 'Household',
      },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Referenced record does not exist' });
  });

  test('marking the pickup Succeeded', async () => {
    const res = await request('PATCH', `/fulfillments/${pickupId}/pickup`, {
      cookie: staff,
      body: { status: 'Succeeded' },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal((await latestAttempt(hamperId, 'Pickup')).Status, 'Succeeded');
  });

  test('a succeeded pickup cannot be changed to Failed', async () => {
    const res = await request('PATCH', `/fulfillments/${pickupId}/pickup`, {
      cookie: staff,
      body: { status: 'Failed' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Succeeded pickup cannot be changed' });
    assert.equal((await latestAttempt(hamperId, 'Pickup')).Status, 'Succeeded');
  });

  test('a second successful pickup for the same hamper is rejected', async () => {
    const res = await request('POST', '/fulfillments/pickup', {
      cookie: staff,
      body: {
        hamperId,
        scheduledDate: '2027-01-06',
        pickupTime: '11:00:00',
        collectorType: 'Proxy',
        proxyName: 'Sam Nguyen',
      },
    });
    assert.equal(res.status, 201);
    const second = await latestAttempt(hamperId, 'Pickup');
    assert.notEqual(second.Fulfillment_ID, pickupId);
    assert.equal(second.Proxy_Name, 'Sam Nguyen');

    const patchRes = await request('PATCH', `/fulfillments/${second.Fulfillment_ID}/pickup`, {
      cookie: staff,
      body: { status: 'Succeeded' },
    });
    assert.equal(patchRes.status, 400);
    assert.deepEqual(await patchRes.json(), { error: 'Hamper already fulfilled successfully' });
  });

  test('an invalid pickup status is rejected', async () => {
    const res = await request('PATCH', `/fulfillments/${pickupId}/pickup`, {
      cookie: staff,
      body: { status: 'Done' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Invalid pickup status' });
  });

  test('a delivery cannot be recorded as a pickup', async () => {
    const res = await request('PATCH', '/fulfillments/2/pickup', {
      cookie: staff,
      body: { status: 'Failed' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Pickup fulfillment does not exist' });
  });
});

describe('deliveries', () => {
  test('a delivery with both drivers is rejected', async () => {
    const res = await request('POST', '/fulfillments/delivery', {
      cookie: staff,
      body: {
        hamperId: 2,
        scheduledDate: '2027-01-07',
        departureTime: '09:00:00',
        driverStaffId: 1,
        driverVolunteerId: 1,
      },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'exactly one driver must be provided' });
  });

  test('a delivery with a volunteer driver is listed with the driver name', async () => {
    const res = await request('POST', '/fulfillments/delivery', {
      cookie: staff,
      body: {
        hamperId: 2,
        scheduledDate: '2027-01-07',
        departureTime: '09:00:00',
        driverVolunteerId: 2,
      },
    });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { ok: true });

    const delivery = await latestAttempt(2, 'Delivery');
    assert.notEqual(delivery.Fulfillment_ID, 2);
    assert.equal(delivery.Status, 'Scheduled');
    assert.equal(delivery.Departure_Time, '09:00:00');
    assert.equal(delivery.Arrival_Time, null);
    assert.equal(delivery.Driver_Name, 'Morgan Diaz');
  });

  test("volunteer 1's deliveries include fulfillment 2; volunteer 2's do not", async () => {
    const mine = await myDeliveries(volunteer1);
    assert.deepEqual(
      mine.find((row) => row.Fulfillment_ID === 2),
      {
        Fulfillment_ID: 2,
        Scheduled_Date: '2026-11-17',
        Status: 'Scheduled',
        Contact_Name: 'Chris Walsh',
        Street: '88 4 Ave SW',
        City: 'Calgary',
        Postal_Code: 'T2P0H5',
        Departure_Time: '09:30:00',
        Arrival_Time: null,
      },
    );

    const theirs = await myDeliveries(volunteer2);
    assert.ok(theirs.every((row) => row.Fulfillment_ID !== 2));
  });

  test('a volunteer cannot record a delivery they do not drive', async () => {
    const res = await request('PATCH', '/fulfillments/2/delivery', {
      cookie: volunteer2,
      body: { status: 'Failed' },
    });
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Delivery not found' });
  });

  test('an invalid delivery status is rejected and nothing changes', async () => {
    for (const status of ['Banana', 'Scheduled']) {
      const res = await request('PATCH', '/fulfillments/2/delivery', {
        cookie: volunteer1,
        body: { status, arrivalTime: '10:15:00' },
      });
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { error: 'Invalid delivery status' });

      const row = (await myDeliveries(volunteer1)).find((r) => r.Fulfillment_ID === 2);
      assert.equal(row.Status, 'Scheduled');
      assert.equal(row.Arrival_Time, null);
    }
  });

  test('the driver records a successful delivery with an arrival time', async () => {
    const res = await request('PATCH', '/fulfillments/2/delivery', {
      cookie: volunteer1,
      body: { status: 'Succeeded', arrivalTime: '10:15:00' },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });

    const row = (await myDeliveries(volunteer1)).find((r) => r.Fulfillment_ID === 2);
    assert.equal(row.Status, 'Succeeded');
    assert.equal(row.Arrival_Time, '10:15:00');
  });

  test('a succeeded delivery cannot be changed to Failed', async () => {
    const res = await request('PATCH', '/fulfillments/2/delivery', {
      cookie: volunteer1,
      body: { status: 'Failed', arrivalTime: '10:20:00' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Succeeded delivery cannot be changed' });

    const row = (await myDeliveries(volunteer1)).find((r) => r.Fulfillment_ID === 2);
    assert.equal(row.Status, 'Succeeded');
    assert.equal(row.Arrival_Time, '10:15:00');
  });

  test('an unknown delivery is rejected', async () => {
    const res = await request('PATCH', '/fulfillments/999/delivery', {
      cookie: staff,
      body: { status: 'Failed' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Fulfillment ID does not exist' });
  });

  test('a delivery for a hamper already picked up cannot succeed', async () => {
    const res = await request('POST', '/fulfillments/delivery', {
      cookie: staff,
      body: {
        hamperId: 1,
        scheduledDate: '2027-01-08',
        departureTime: '13:00:00',
        driverStaffId: 2,
      },
    });
    assert.equal(res.status, 201);
    const delivery = await latestAttempt(1, 'Delivery');
    assert.equal(delivery.Driver_Name, 'Sam Patel');

    const patchRes = await request('PATCH', `/fulfillments/${delivery.Fulfillment_ID}/delivery`, {
      cookie: staff,
      body: { status: 'Succeeded', arrivalTime: '13:40:00' },
    });
    assert.equal(patchRes.status, 400);
    assert.deepEqual(await patchRes.json(), { error: 'Hamper already fulfilled successfully' });
  });
});

describe('access control', () => {
  test('signed out is 401', async () => {
    const res = await request('GET', '/fulfillments');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Login required' });
  });

  test('a volunteer is 403 on the staff list', async () => {
    const res = await request('GET', '/fulfillments', { cookie: volunteer1 });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Forbidden' });
  });
});
