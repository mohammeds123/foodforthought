// /api/volunteers: register volunteers and their skills.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

// GET /api/volunteers
// Returns a list of all volunteers and their skills.
// Requires the user to be logged in as staff.
router.get('/', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT V.Volunteer_ID, V.Volunteer_Name, V.Start_Date, V.Email, V.Phone,
            GROUP_CONCAT(VS.Skill ORDER BY VS.Skill SEPARATOR ', ') AS Skills
     FROM VOLUNTEER AS V
     LEFT JOIN VOLUNTEER_SKILL AS VS ON VS.Volunteer_ID = V.Volunteer_ID
     GROUP BY V.Volunteer_ID
     ORDER BY V.Volunteer_Name, V.Volunteer_ID`,
  );
  res.json(rows);
});

// POST /api/volunteers
// Registers a new volunteer.
router.post('/', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['volunteerName']);
  const { volunteerName, startDate, email, phone } = req.body;

  const [result] = await pool.query(
    'INSERT INTO VOLUNTEER (Volunteer_Name, Start_Date, Email, Phone) VALUES (?, ?, ?, ?)',
    [volunteerName, startDate || null, email || null, phone || null],
  );
  res.status(201).json({ volunteerId: result.insertId });
});

// POST /api/volunteers/:id/skills
// Adds a skill to a volunteer.
// Trims the skill and checks if it is empty before inserting it into the database.
router.post('/:id/skills', requireRole('staff'), async (req, res) => {
  const volunteerId = parseId(req.params.id, 'volunteer ID');
  requireFields(req.body, ['skill']);
  const { skill } = req.body;

  if (typeof skill !== 'string') throw new HttpError(400, 'Invalid skill');

  await pool.query('INSERT INTO VOLUNTEER_SKILL (Volunteer_ID, Skill) VALUES (?, ?)', [
    volunteerId,
    skill.trim(),
  ]);
  res.status(201).json({ ok: true });
});

export default router;
