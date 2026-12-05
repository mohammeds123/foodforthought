import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { resetDb, startServer } from './helpers.js';

let baseUrl;
let close;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
});

after(() => close());

test('GET /api/health answers 200 when MySQL is reachable', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: false });
});

test('an unknown /api path answers 404 JSON', async () => {
  const res = await fetch(`${baseUrl}/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});

test('a malformed JSON body answers 400', async () => {
  const res = await fetch(`${baseUrl}/households`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"contactName": ',
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Malformed JSON body' });
});
