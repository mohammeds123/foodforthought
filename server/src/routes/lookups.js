// /api/lookups: read-only options for form dropdowns. Names only, never contact details.
import { Router } from 'express';
import pool from '../db.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/dietary-needs', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Need_Name, Need_Type FROM DIETARY_NEED ORDER BY Need_Name',
  );
  res.json(rows);
});

router.get('/food-items', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Item_ID, Item_Name, Food_Category FROM FOOD_ITEM ORDER BY Item_Name, Item_ID',
  );
  res.json(rows);
});

router.get('/locations', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT Location_ID, Location_Name, Storage_Type
     FROM STORAGE_LOCATION ORDER BY Location_Name, Location_ID`,
  );
  res.json(rows);
});

router.get('/donors', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Donor_ID, Donor_Name FROM DONOR ORDER BY Donor_Name, Donor_ID',
  );
  res.json(rows);
});

router.get('/volunteers', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Volunteer_ID, Volunteer_Name FROM VOLUNTEER ORDER BY Volunteer_Name, Volunteer_ID',
  );
  res.json(rows);
});

// Volunteers need these two to build a hamper: the supervising staff member and the household.
router.get('/staff', requireRole('staff', 'volunteer'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Staff_ID, Staff_Name FROM STAFF ORDER BY Staff_Name, Staff_ID',
  );
  res.json(rows);
});

router.get('/households', requireRole('staff', 'volunteer'), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT Household_ID, Contact_Name FROM HOUSEHOLD ORDER BY Contact_Name, Household_ID',
  );
  res.json(rows);
});

export default router;
