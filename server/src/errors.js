// Every API error is sent as { error: message } (ARCHITECTURE.md 3.3).

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// MySQL errors caused by bad input. Their messages are safe to show: SIGNAL texts are
// written for users, and the others name the column or rule that failed.
const BAD_INPUT_ERRNOS = [
  1644, // SIGNAL SQLSTATE '45000' in a stored procedure
  3819, // CHECK constraint violated
  1048, // NULL in a NOT NULL column
  1292, // invalid date or time
  1366, // invalid number
  1406, // value too long for its column
];

function toResponse(err) {
  if (err instanceof HttpError) return [err.status, err.message];
  if (err?.type === 'entity.parse.failed') return [400, 'Malformed JSON body'];
  if (BAD_INPUT_ERRNOS.includes(err?.errno)) return [400, err.sqlMessage];
  if (err?.errno === 1452) return [400, 'Referenced record does not exist'];
  if (err?.errno === 1062) return [409, 'Already exists'];
  if (err?.errno === 1451) return [409, 'Record is in use and cannot be deleted'];
  return [500, 'Internal server error'];
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const [status, message] = toResponse(err);
  if (status === 500) console.error(err);
  res.status(status).json({ error: message });
}
