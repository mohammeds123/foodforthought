// /api/inventory: expiring soon, low stock and lot status.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

router.get('/lots', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       il.Donation_ID,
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
     ORDER BY il.Expiry_Date IS NULL, il.Expiry_Date, il.Donation_ID, il.Lot_Line_No`,
  );
  res.json(rows);
});

// Report 3 "View Expiring Soon": available lots with stock that expire in the next seven days.
router.get('/expiring', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       il.Donation_ID,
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
     WHERE il.Lot_Status = 'Available'
       AND il.Quantity_On_Hand > 0
       AND il.Expiry_Date BETWEEN CURDATE() AND CURDATE() + INTERVAL 7 DAY
     ORDER BY il.Expiry_Date, il.Donation_ID, il.Lot_Line_No`,
  );
  res.json(rows);
});

// Report 3 "View Low Stock": the rows returned by sp_low_stock.
router.get('/low-stock', requireRole('staff'), async (req, res) => {
  const [results] = await pool.query('CALL sp_low_stock()');
  res.json(results[0]);
});

// Report 3 "Update Lot Status". affectedRows is 0 when the value is unchanged,
// so a no-op still has to check that the lot exists.
router.patch('/lots/:donationId/:lotLineNo', requireRole('staff'), async (req, res) => {
  const donationId = parseId(req.params.donationId, 'donation ID');
  const lotLineNo = parseId(req.params.lotLineNo, 'lot line number');
  requireFields(req.body, ['lotStatus']);

  const [result] = await pool.query(
    `UPDATE INVENTORY_LOT
     SET Lot_Status = ?
     WHERE Donation_ID = ? AND Lot_Line_No = ?`,
    [req.body.lotStatus, donationId, lotLineNo],
  );
  if (result.affectedRows === 0) {
    const [lots] = await pool.query(
      'SELECT 1 FROM INVENTORY_LOT WHERE Donation_ID = ? AND Lot_Line_No = ?',
      [donationId, lotLineNo],
    );
    if (lots.length === 0) throw new HttpError(404, 'Lot not found');
  }
  res.json({ ok: true });
});

export default router;
