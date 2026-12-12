// /api/donors: add donors and donor contact info.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { updateColumns } from '../update.js';
import { requireFields } from '../validate.js';

const router = Router();

// Contact fields a donor may change on its own row; anything else in the body is ignored.
const CONTACT_COLUMNS = {
  email: 'Email',
  phone: 'Phone',
};

// Report 3 "Add Donor". Only the donor name is required.
router.post('/', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['donorName']);
  const { donorName, donorType, email, phone } = req.body;

  const [result] = await pool.query(
    `INSERT INTO DONOR (Donor_Name, Donor_Type, Email, Phone)
     VALUES (?, ?, ?, ?)`,
    [donorName, donorType ?? null, email ?? null, phone ?? null],
  );
  res.status(201).json({ donorId: result.insertId });
});

// A donor reads and updates its own contact details; the ID comes from the session.
router.get('/me', requireRole('donor'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT Donor_Name, Donor_Type, Email, Phone
     FROM DONOR
     WHERE Donor_ID = ?`,
    [req.session.account.id],
  );
  if (rows.length === 0) throw new HttpError(404, 'Donor not found');
  res.json(rows[0]);
});

router.patch('/me', requireRole('donor'), async (req, res) => {
  await updateColumns(
    'DONOR',
    'Donor_ID',
    req.session.account.id,
    CONTACT_COLUMNS,
    req.body,
    'Donor not found',
  );
  res.json({ ok: true });
});

export default router;
