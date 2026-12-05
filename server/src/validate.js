import { HttpError } from './errors.js';

const MAX_ID = 2147483647; // every *_ID column is a MySQL INT

// IDs arrive as strings in URLs and as numbers in JSON bodies.
export function parseId(value, label) {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return id;
}

// A field is missing when it is absent, null or a blank string.
export function requireFields(body, names) {
  for (const name of names) {
    const value = body?.[name];
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
      throw new HttpError(400, `Missing field: ${name}`);
    }
  }
}
