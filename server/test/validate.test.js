import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpError } from '../src/errors.js';
import { parseId, requireFields } from '../src/validate.js';

test('parseId accepts a positive whole number from a URL or a JSON body', () => {
  assert.equal(parseId('7', 'household ID'), 7);
  assert.equal(parseId(7, 'household ID'), 7);
});

test('parseId rejects anything else with 400 Invalid <label>', () => {
  for (const value of ['0', 'abc', '-1', '1.5', '', 2.5, undefined]) {
    assert.throws(() => parseId(value, 'household ID'), {
      status: 400,
      message: 'Invalid household ID',
    });
  }
});

test('requireFields passes when every field has a value', () => {
  assert.doesNotThrow(() =>
    requireFields({ contactName: 'Ana', householdSize: 0 }, ['contactName', 'householdSize']),
  );
});

test('requireFields reports the first missing or blank field', () => {
  const body = { contactName: '  ', phone: null };
  assert.throws(
    () => requireFields(body, ['contactName', 'phone', 'email']),
    (err) => {
      assert.ok(err instanceof HttpError);
      assert.equal(err.status, 400);
      assert.equal(err.message, 'Missing field: contactName');
      return true;
    },
  );
  assert.throws(() => requireFields(undefined, ['email']), { message: 'Missing field: email' });
});
