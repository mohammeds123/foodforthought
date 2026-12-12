// /api/households: register households, assign dietary needs, household contact info.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

// Contact fields a household may change on its own row; anything else in the body is ignored.
const CONTACT_COLUMNS = {
  phone: 'Phone',
  email: 'Email',
  street: 'Street',
  city: 'City',
  postalCode: 'Postal_Code',
};

router.get('/', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       Household_ID,
       Contact_Name,
       Phone,
       Email,
       City,
       Household_Size,
       Registration_Date,
       Duplicate_Flag
     FROM HOUSEHOLD
     ORDER BY Contact_Name, Household_ID`,
  );
  res.json(rows);
});

// Report 3 "Register Household". Only the contact name is required.
router.post('/', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['contactName']);
  const { contactName, phone, email, street, city, postalCode, householdSize } = req.body;

  const [result] = await pool.query(
    `INSERT INTO HOUSEHOLD
       (Contact_Name, Phone, Email, Street, City, Postal_Code, Registration_Date, Household_Size)
     VALUES (?, ?, ?, ?, ?, ?, CURDATE(), ?)`,
    [
      contactName,
      phone ?? null,
      email ?? null,
      street ?? null,
      city ?? null,
      postalCode ?? null,
      householdSize ?? null,
    ],
  );
  res.status(201).json({ householdId: result.insertId });
});

// A household reads and updates its own contact details; the ID comes from the session.
router.get('/me', requireRole('household'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT Contact_Name, Phone, Email, Street, City, Postal_Code
     FROM HOUSEHOLD
     WHERE Household_ID = ?`,
    [req.session.account.id],
  );
  res.json(rows[0]);
});

router.patch('/me', requireRole('household'), async (req, res) => {
  const body = req.body ?? {};
  const assignments = [];
  const params = [];
  for (const [field, column] of Object.entries(CONTACT_COLUMNS)) {
    if (Object.hasOwn(body, field)) {
      assignments.push(`${column} = ?`);
      params.push(body[field]);
    }
  }

  if (assignments.length > 0) {
    params.push(req.session.account.id);
    await pool.query(
      `UPDATE HOUSEHOLD SET ${assignments.join(', ')} WHERE Household_ID = ?`,
      params,
    );
  }
  res.json({ ok: true });
});

router.get('/:id/needs', requireRole('staff'), async (req, res) => {
  const householdId = parseId(req.params.id, 'household ID');
  const [rows] = await pool.query(
    `SELECT dn.Need_Name, dn.Need_Type
     FROM REQUIRES AS r
     JOIN DIETARY_NEED AS dn ON dn.Need_Name = r.Need_Name
     WHERE r.Household_ID = ?
     ORDER BY dn.Need_Name`,
    [householdId],
  );
  res.json(rows);
});

// Unknown household or need fails the foreign key (400); a duplicate is 409 (errors.js).
router.post('/:id/needs', requireRole('staff'), async (req, res) => {
  const householdId = parseId(req.params.id, 'household ID');
  requireFields(req.body, ['needName']);

  await pool.query('INSERT INTO REQUIRES (Household_ID, Need_Name) VALUES (?, ?)', [
    householdId,
    req.body.needName,
  ]);
  res.status(201).json({ ok: true });
});

router.delete('/:id/needs/:needName', requireRole('staff'), async (req, res) => {
  const householdId = parseId(req.params.id, 'household ID');
  const [result] = await pool.query(
    'DELETE FROM REQUIRES WHERE Household_ID = ? AND Need_Name = ?',
    [householdId, req.params.needName],
  );
  if (result.affectedRows === 0) throw new HttpError(404, 'Dietary need not assigned');
  res.status(204).end();
});

router.get('/:id', requireRole('staff'), async (req, res) => {
  const householdId = parseId(req.params.id, 'household ID');
  const [rows] = await pool.query(
    `SELECT
       Household_ID,
       Contact_Name,
       Phone,
       Email,
       Street,
       City,
       Postal_Code,
       Registration_Date,
       Duplicate_Flag,
       Household_Size
     FROM HOUSEHOLD
     WHERE Household_ID = ?`,
    [householdId],
  );
  if (rows.length === 0) throw new HttpError(404, 'Household not found');
  res.json(rows[0]);
});

export default router;
