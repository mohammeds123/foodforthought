import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { requireLogin, requireRole } from '../src/middleware/auth.js';
import { login, resetDb, startServer } from './helpers.js';

let baseUrl;
let close;

before(async () => {
  await resetDb();
  ({ baseUrl, close } = await startServer());
});

after(() => close());

function postLogin(body) {
  return fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function me(cookie) {
  const res = await fetch(`${baseUrl}/auth/me`, { headers: cookie ? { Cookie: cookie } : {} });
  assert.equal(res.status, 200);
  return res.json();
}

describe('POST /api/auth/login', () => {
  const seedAccounts = [
    { role: 'staff', email: 'jordan@fft.local', id: 1, name: 'Jordan Lee' },
    { role: 'staff', email: 'sam@fft.local', id: 2, name: 'Sam Patel' },
    { role: 'volunteer', email: 'riley@example.com', id: 1, name: 'Riley Chen' },
    { role: 'volunteer', email: 'morgan@example.com', id: 2, name: 'Morgan Diaz' },
    { role: 'household', email: 'taylor@example.com', id: 1, name: 'Taylor Nguyen' },
    { role: 'household', email: 'chris@example.com', id: 2, name: 'Chris Walsh' },
    { role: 'donor', email: 'give@example.org', id: 1, name: 'Calgary Food Bank Partner' },
    { role: 'donor', email: 'amina@example.com', id: 2, name: 'Amina Khan' },
  ];

  for (const { role, email, id, name } of seedAccounts) {
    test(`${email} signs in as ${role}`, async () => {
      const res = await postLogin({ role, email });
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { role, id, name });
    });
  }

  test('a seed email under the wrong role is 401 Account not found', async () => {
    const res = await postLogin({ role: 'staff', email: 'taylor@example.com' });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Account not found' });
  });

  test('an unknown role is 400', async () => {
    const res = await postLogin({ role: 'admin', email: 'jordan@fft.local' });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Invalid role' });
  });

  test('a missing email is 400', async () => {
    const res = await postLogin({ role: 'staff' });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Missing field: email' });
  });

  test('an email that is not text is 400', async () => {
    const res = await postLogin({ role: 'staff', email: ['jordan@fft.local'] });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Invalid email' });
  });
});

describe('session', () => {
  test('/me is null before sign-in, the account after, and null again after logout', async () => {
    assert.equal(await me(), null);

    const cookie = await login('household', 'taylor@example.com');
    assert.deepEqual(await me(cookie), { role: 'household', id: 1, name: 'Taylor Nguyen' });

    const res = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 204);
    assert.equal(await me(cookie), null);
  });
});

describe('requireLogin and requireRole', () => {
  const signedOut = { session: {} };
  const staff = { session: { account: { role: 'staff', id: 1, name: 'Jordan Lee' } } };

  // Calls the guard and reports whether it let the request through to next().
  function passes(guard, req) {
    let called = false;
    guard(req, {}, () => {
      called = true;
    });
    return called;
  }

  test('requireLogin: 401 when signed out, next() when signed in', () => {
    assert.throws(() => passes(requireLogin, signedOut), {
      status: 401,
      message: 'Login required',
    });
    assert.equal(passes(requireLogin, staff), true);
  });

  test('requireRole: 401 when signed out, 403 for another role, next() for a listed role', () => {
    const guard = requireRole('staff', 'volunteer');
    assert.throws(() => passes(guard, signedOut), { status: 401, message: 'Login required' });
    assert.throws(() => passes(requireRole('donor'), staff), { status: 403, message: 'Forbidden' });
    assert.equal(passes(guard, staff), true);
  });
});
