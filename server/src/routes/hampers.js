// /api/hampers: build hampers, list hampers and packing lists, and show household hamper status.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

router.post('/', requireRole('staff', 'volunteer'), async (req, res) => {
  requireFields(req.body, ['householdId']);
  const householdId = parseId(req.body.householdId, 'household ID');

  let staffId = req.session.account.id;
  if (req.session.account.role === 'volunteer') {
    // HAMPER.Staff_ID is NOT NULL, so volunteers name their supervising staff member.
    requireFields(req.body, ['staffId']);
    staffId = parseId(req.body.staffId, 'staff ID');
  }

  await pool.query('CALL sp_build_hamper(?, ?)', [householdId, staffId]);
  res.status(201).json({ ok: true });
});

router.get('/', requireRole('staff', 'volunteer'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       h.Hamper_ID,
       h.Build_Date,
       h.Household_ID,
       hh.Contact_Name,
       s.Staff_Name,
       CAST(COALESCE(SUM(pf.Quantity_Taken), 0) AS UNSIGNED) AS Item_Count
     FROM HAMPER AS h
     JOIN HOUSEHOLD AS hh ON hh.Household_ID = h.Household_ID
     JOIN STAFF AS s ON s.Staff_ID = h.Staff_ID
     LEFT JOIN PACKED_FROM AS pf ON pf.Hamper_ID = h.Hamper_ID
     GROUP BY h.Hamper_ID, h.Build_Date, h.Household_ID, hh.Contact_Name, s.Staff_Name
     ORDER BY h.Build_Date DESC, h.Hamper_ID DESC`,
  );
  res.json(rows);
});

router.get('/mine', requireRole('household'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       h.Hamper_ID,
       h.Build_Date,
       f.Status,
       f.Scheduled_Date,
       CASE
         WHEN p.Fulfillment_ID IS NOT NULL THEN 'Pickup'
         WHEN d.Fulfillment_ID IS NOT NULL THEN 'Delivery'
         ELSE NULL
       END AS Fulfillment_Type,
       p.Pickup_Time,
       d.Departure_Time,
       d.Arrival_Time
     FROM HAMPER AS h
     LEFT JOIN FULFILLMENT AS f ON h.Hamper_ID = f.Hamper_ID
     LEFT JOIN PICKUP AS p ON f.Fulfillment_ID = p.Fulfillment_ID
     LEFT JOIN DELIVERY AS d ON f.Fulfillment_ID = d.Fulfillment_ID
     WHERE h.Household_ID = ?
     ORDER BY h.Build_Date DESC, h.Hamper_ID DESC, f.Scheduled_Date DESC, f.Fulfillment_ID DESC`,
    [req.session.account.id],
  );
  res.json(rows);
});

router.get('/:id', requireRole('staff', 'volunteer'), async (req, res) => {
  const hamperId = parseId(req.params.id, 'hamper ID');

  const [hampers] = await pool.query(
    `SELECT h.Hamper_ID, h.Build_Date, hh.Contact_Name, s.Staff_Name
     FROM HAMPER AS h
     JOIN HOUSEHOLD AS hh ON hh.Household_ID = h.Household_ID
     JOIN STAFF AS s ON s.Staff_ID = h.Staff_ID
     WHERE h.Hamper_ID = ?`,
    [hamperId],
  );
  if (hampers.length === 0) throw new HttpError(404, 'Hamper not found');

  const [items] = await pool.query(
    `SELECT
       fi.Item_Name,
       fi.Food_Category,
       pf.Donation_ID,
       pf.Lot_Line_No,
       sl.Location_Name,
       pf.Quantity_Taken
     FROM PACKED_FROM AS pf
     JOIN INVENTORY_LOT AS il
       ON il.Donation_ID = pf.Donation_ID AND il.Lot_Line_No = pf.Lot_Line_No
     JOIN FOOD_ITEM AS fi ON fi.Item_ID = il.Item_ID
     JOIN STORAGE_LOCATION AS sl ON sl.Location_ID = il.Location_ID
     WHERE pf.Hamper_ID = ?
     ORDER BY fi.Item_Name, pf.Donation_ID, pf.Lot_Line_No`,
    [hamperId],
  );

  res.json({ hamper: hampers[0], items });
});

export default router;
