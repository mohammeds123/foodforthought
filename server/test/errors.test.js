import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorHandler, HttpError } from '../src/errors.js';

// Runs errorHandler against a stand-in response and returns what it sent.
function handle(err) {
  const res = {
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  errorHandler(err, {}, res, () => assert.fail('next() should not be called'));
  return { status: res.statusCode, body: res.body };
}

// mysql2 errors carry the MySQL error number in errno and the message in sqlMessage.
function mysqlError(errno, sqlMessage) {
  return Object.assign(new Error(sqlMessage), { errno, sqlMessage });
}

test('an HttpError keeps its status and message', () => {
  assert.deepEqual(handle(new HttpError(404, 'Household not found')), {
    status: 404,
    body: { error: 'Household not found' },
  });
});

test('a SIGNAL from a stored procedure (1644) is a 400 with the SIGNAL text', () => {
  assert.deepEqual(handle(mysqlError(1644, 'No eligible inventory available')), {
    status: 400,
    body: { error: 'No eligible inventory available' },
  });
});

test("a failed CHECK constraint (3819) is a 400 with MySQL's message", () => {
  const message = "Check constraint 'chk_lot_status' is violated.";
  assert.deepEqual(handle(mysqlError(3819, message)), { status: 400, body: { error: message } });
});

test('a missing referenced row (1452) is a 400', () => {
  assert.deepEqual(handle(mysqlError(1452, 'Cannot add or update a child row')), {
    status: 400,
    body: { error: 'Referenced record does not exist' },
  });
});

test('a duplicate key (1062) is a 409', () => {
  assert.deepEqual(handle(mysqlError(1062, "Duplicate entry '1-1' for key 'PRIMARY'")), {
    status: 409,
    body: { error: 'Already exists' },
  });
});

test('a row that is still referenced (1451) is a 409', () => {
  assert.deepEqual(handle(mysqlError(1451, 'Cannot delete or update a parent row')), {
    status: 409,
    body: { error: 'Record is in use and cannot be deleted' },
  });
});

test('any other error is a 500 that is logged but not sent to the client', (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const err = new Error('connect ECONNREFUSED 127.0.0.1:3306');
  assert.deepEqual(handle(err), { status: 500, body: { error: 'Internal server error' } });
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments[0], err);
});
