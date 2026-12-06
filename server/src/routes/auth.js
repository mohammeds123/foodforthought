// /api/auth: sign in by role and email, sign out, current account.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireFields } from '../validate.js';

const router = Router();

// Report 3 "Select Role and Sign In": each role signs in against its own table. The SQL is
// fixed here and chosen by role, never built from the request. If two rows share an email,
// the lower ID signs in.
const SIGN_IN_QUERIES = {
  staff: `SELECT Staff_ID AS Account_ID, Staff_Name AS Account_Name
    FROM STAFF WHERE Email = ? ORDER BY Staff_ID LIMIT 1`,
  volunteer: `SELECT Volunteer_ID AS Account_ID, Volunteer_Name AS Account_Name
    FROM VOLUNTEER WHERE Email = ? ORDER BY Volunteer_ID LIMIT 1`,
  household: `SELECT Household_ID AS Account_ID, Contact_Name AS Account_Name
    FROM HOUSEHOLD WHERE Email = ? ORDER BY Household_ID LIMIT 1`,
  donor: `SELECT Donor_ID AS Account_ID, Donor_Name AS Account_Name
    FROM DONOR WHERE Email = ? ORDER BY Donor_ID LIMIT 1`,
};

router.post('/login', async (req, res) => {
  requireFields(req.body, ['role', 'email']);
  const { role, email } = req.body;
  if (!Object.hasOwn(SIGN_IN_QUERIES, role)) throw new HttpError(400, 'Invalid role');
  if (typeof email !== 'string') throw new HttpError(400, 'Invalid email');

  const [rows] = await pool.query(SIGN_IN_QUERIES[role], [email.trim()]);
  if (rows.length === 0) throw new HttpError(401, 'Account not found');

  // A new session ID on every sign-in, so an ID set before signing in cannot be reused.
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
  req.session.account = { role, id: rows[0].Account_ID, name: rows[0].Account_Name };
  res.json(req.session.account);
});

router.post('/logout', async (req, res) => {
  await new Promise((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
  res.status(204).end();
});

router.get('/me', (req, res) => {
  res.json(req.session.account ?? null);
});

export default router;
