// /api/shifts: create shifts, browse open shifts and sign up.
import { Router } from 'express';
import pool from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

// GET /api/shifts
// Returns a list of all shifts, newest first.
router.get('/', requireRole('staff', 'volunteer'), async (req, res) => {
  const { role, id } = req.session.account;
  const volunteerId = role === 'volunteer' ? id : null;

  const [rows] = await pool.query(
    `SELECT S.Shift_ID, S.Shift_Date, S.Start_Time, S.End_Time, S.Duty,
       ST.Staff_Name,
       (SELECT GROUP_CONCAT(V.Volunteer_Name ORDER BY V.Volunteer_Name SEPARATOR ', ')
        FROM SIGN_UP AS SU2
        JOIN VOLUNTEER AS V ON V.Volunteer_ID = SU2.Volunteer_ID
        WHERE SU2.Shift_ID = S.Shift_ID) AS Volunteer_Names,
       (SU.Volunteer_ID IS NOT NULL) AS Is_Signed_Up
       FROM SHIFT AS S
       JOIN STAFF AS ST ON ST.Staff_ID = S.Staff_ID
       LEFT JOIN SIGN_UP  AS SU ON SU.Shift_ID = S.Shift_ID AND SU.Volunteer_ID = ?
       ORDER BY S.Shift_Date DESC, S.Start_Time DESC, S.Shift_ID DESC`,
    [volunteerId],
  );
  res.json(rows);
});

// POST /api/shifts
// Creates a new shift.
router.post('/', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['shiftDate']);
  const { shiftDate, startTime, endTime, duty } = req.body;

  const [result] = await pool.query(
    'INSERT INTO SHIFT (Shift_Date, Start_Time, End_Time, Duty, Staff_ID) VALUES (?, ?, ?, ?, ?)',
    [shiftDate, startTime || null, endTime || null, duty || null, req.session.account.id],
  );

  res.status(201).json({ shiftId: result.insertId });
});

// POST /api/shifts/:id/signup
// Signs up a volunteer for a shift.
router.post('/:id/signup', requireRole('volunteer'), async (req, res) => {
  const shiftId = parseId(req.params.id, 'shift id');
  await pool.query('CALL sp_confirm_shift(?, ?)', [req.session.account.id, shiftId]);

  res.status(201).json({ ok: true });
});

export default router;
