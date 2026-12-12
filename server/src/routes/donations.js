// /api/donations: record donations and their inventory lots.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

// Report 3 "Record Donation". Staff_ID comes from the session; the date defaults to today in SQL.
router.post('/', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['donorId', 'donationType']);
  const { donationType, fundAmount, dateReceived } = req.body;

  const [result] = await pool.query(
    `INSERT INTO DONATION (Date_Received, Donation_Type, Fund_Amount, Donor_ID, Staff_ID)
     VALUES (COALESCE(?, CURDATE()), ?, ?, ?, ?)`,
    [
      dateReceived ?? null,
      donationType,
      fundAmount ?? null,
      parseId(req.body.donorId, 'donor ID'),
      req.session.account.id,
    ],
  );
  res.status(201).json({ donationId: result.insertId });
});

router.get('/', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       d.Donation_ID,
       d.Date_Received,
       d.Donation_Type,
       d.Fund_Amount,
       dn.Donor_Name,
       s.Staff_Name,
       COUNT(il.Lot_Line_No) AS Lot_Count
     FROM DONATION AS d
     JOIN DONOR AS dn ON dn.Donor_ID = d.Donor_ID
     JOIN STAFF AS s ON s.Staff_ID = d.Staff_ID
     LEFT JOIN INVENTORY_LOT AS il ON il.Donation_ID = d.Donation_ID
     GROUP BY
       d.Donation_ID, d.Date_Received, d.Donation_Type, d.Fund_Amount, dn.Donor_Name, s.Staff_Name
     ORDER BY d.Date_Received DESC, d.Donation_ID DESC`,
  );
  res.json(rows);
});

// Report 3 "View My Donations".
router.get('/mine', requireRole('donor'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT Donation_ID, Date_Received, Donation_Type, Fund_Amount
     FROM DONATION
     WHERE Donor_ID = ?
     ORDER BY Date_Received DESC`,
    [req.session.account.id],
  );
  res.json(rows);
});

router.get('/:id/lots', requireRole('staff', 'donor'), async (req, res) => {
  const donationId = parseId(req.params.id, 'donation ID');

  const [donations] = await pool.query('SELECT Donor_ID FROM DONATION WHERE Donation_ID = ?', [
    donationId,
  ]);
  if (donations.length === 0) throw new HttpError(404, 'Donation not found');
  // A donor asking about someone else's donation gets the same answer as an unknown ID.
  if (req.session.account.role === 'donor' && donations[0].Donor_ID !== req.session.account.id) {
    throw new HttpError(404, 'Donation not found');
  }

  const [rows] = await pool.query(
    `SELECT
       il.Lot_Line_No,
       fi.Item_Name,
       fi.Food_Category,
       sl.Location_Name,
       il.Quantity_On_Hand,
       il.Expiry_Date,
       il.Lot_Status
     FROM INVENTORY_LOT AS il
     JOIN FOOD_ITEM AS fi ON fi.Item_ID = il.Item_ID
     JOIN STORAGE_LOCATION AS sl ON sl.Location_ID = il.Location_ID
     WHERE il.Donation_ID = ?
     ORDER BY il.Lot_Line_No`,
    [donationId],
  );
  res.json(rows);
});

// One INSERT ... SELECT numbers the lot after the donation's current highest line.
router.post('/:id/lots', requireRole('staff'), async (req, res) => {
  const donationId = parseId(req.params.id, 'donation ID');
  requireFields(req.body, ['itemId', 'locationId', 'quantity', 'expiryDate']);
  const { quantity, expiryDate } = req.body;

  const [result] = await pool.query(
    `INSERT INTO INVENTORY_LOT
       (Donation_ID, Lot_Line_No, Quantity_On_Hand, Expiry_Date, Lot_Status, Item_ID, Location_ID)
     SELECT
       d.Donation_ID,
       COALESCE(MAX(il.Lot_Line_No), 0) + 1,
       ?,
       ?,
       'Available',
       ?,
       ?
     FROM DONATION AS d
     LEFT JOIN INVENTORY_LOT AS il ON il.Donation_ID = d.Donation_ID
     WHERE d.Donation_ID = ?
     GROUP BY d.Donation_ID`,
    [
      quantity,
      expiryDate,
      parseId(req.body.itemId, 'item ID'),
      parseId(req.body.locationId, 'location ID'),
      donationId,
    ],
  );
  // The INSERT selects from DONATION, so an unknown donation inserts no row.
  if (result.affectedRows === 0) throw new HttpError(400, 'Referenced record does not exist');
  res.status(201).json({ ok: true });
});

export default router;
