// Applies a partial update to one row, changing only the allowed columns present in the body.
import pool from './db.js';
import { HttpError } from './errors.js';

export async function updateColumns(table, idColumn, id, columns, body, notFoundMessage) {
  const assignments = [];
  const params = [];
  for (const [field, column] of Object.entries(columns)) {
    if (Object.hasOwn(body ?? {}, field)) {
      assignments.push(`${column} = ?`);
      params.push(body[field]);
    }
  }
  if (assignments.length === 0) return;

  params.push(id);
  const [result] = await pool.query(
    `UPDATE ${table} SET ${assignments.join(', ')} WHERE ${idColumn} = ?`,
    params,
  );
  if (result.affectedRows === 0) throw new HttpError(404, notFoundMessage);
}
