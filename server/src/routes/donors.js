// /api/donors: add donors and donor contact info.
import { Router } from 'express';
import pool from '../db.js';
import { requireRole } from '../middleware/auth.js';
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
  res.json(rows[0]);
});

router.patch('/me', requireRole('donor'), async (req, res) => {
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
    await pool.query(`UPDATE DONOR SET ${assignments.join(', ')} WHERE Donor_ID = ?`, params);
  }
  res.json({ ok: true });
});

export default router;
