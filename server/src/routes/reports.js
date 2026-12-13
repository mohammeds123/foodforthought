// /api/reports: donations, inventory and deliveries reports.
import { Router } from 'express';
import pool from '../db.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/donations', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(Date_Received, '%Y-%m') AS Month,
            Donation_Type,
            COUNT(*) AS Donation_Count,
            COALESCE(SUM(Fund_Amount), 0) AS Total_Funds
     FROM DONATION
     GROUP BY Month, Donation_Type
     ORDER BY Month DESC, Donation_Type`,
  );
  res.json(rows);
});

// The status filter sits in the join so items with no available lots still appear with 0.
// SUM over INT comes back as DECIMAL, which mysql2 sends as a string, hence the CAST.
router.get('/inventory', requireRole('staff'), async(req, res) => {
  const [rows] = await pool.query(
        `SELECT fi.Item_Name,
            fi.Food_Category,
            fi.Low_Stock_Threshold,
            CAST(COALESCE(SUM(il.Quantity_On_Hand), 0) AS UNSIGNED) AS Quantity_Available,
            COUNT(il.Item_ID) AS Lot_Count
     FROM FOOD_ITEM AS fi
     LEFT JOIN INVENTORY_LOT AS il
       ON il.Item_ID = fi.Item_ID AND il.Lot_Status = 'Available'
     GROUP BY fi.Item_ID
     ORDER BY fi.Food_Category, fi.Item_Name`,
  );
  res.json(rows);
});

router.get('/deliveries', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT CASE
              WHEN p.Fulfillment_ID IS NOT NULL THEN 'Pickup'
              WHEN d.Fulfillment_ID IS NOT NULL THEN 'Delivery'
            END AS Fulfillment_Type,
            f.Status,
            COUNT(*) AS Attempt_Count
     FROM FULFILLMENT AS f
     LEFT JOIN PICKUP AS p ON p.Fulfillment_ID = f.Fulfillment_ID
     LEFT JOIN DELIVERY AS d ON d.Fulfillment_ID = f.Fulfillment_ID
     GROUP BY Fulfillment_Type, f.Status
     ORDER BY Fulfillment_Type, f.Status`,
  );
  res.json(rows);
});


export default router;
