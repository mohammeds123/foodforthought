// /api/fulfillments: schedule and record pickups and deliveries.
import { Router } from 'express';
import pool from '../db.js';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { parseId, requireFields } from '../validate.js';

const router = Router();

router.get('/', requireRole('staff'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       f.Fulfillment_ID,
       CASE
         WHEN p.Fulfillment_ID IS NOT NULL THEN 'Pickup'
         WHEN d.Fulfillment_ID IS NOT NULL THEN 'Delivery'
       END AS Fulfillment_Type,
       f.Status,
       f.Scheduled_Date,
       f.Hamper_ID,
       hh.Contact_Name,
       p.Pickup_Time,
       p.Collector_Type,
       p.Proxy_Name,
       d.Departure_Time,
       d.Arrival_Time,
       COALESCE(s.Staff_Name, v.Volunteer_Name) AS Driver_Name
     FROM FULFILLMENT AS f
     JOIN HAMPER AS h ON h.Hamper_ID = f.Hamper_ID
     JOIN HOUSEHOLD AS hh ON hh.Household_ID = h.Household_ID
     LEFT JOIN PICKUP AS p ON p.Fulfillment_ID = f.Fulfillment_ID
     LEFT JOIN DELIVERY AS d ON d.Fulfillment_ID = f.Fulfillment_ID
     LEFT JOIN STAFF AS s ON s.Staff_ID = d.Driver_Staff_ID
     LEFT JOIN VOLUNTEER AS v ON v.Volunteer_ID = d.Driver_Volunteer_ID
     ORDER BY f.Scheduled_Date DESC, f.Fulfillment_ID DESC`,
  );
  res.json(rows);
});

// Report 3 "View My Deliveries", plus the delivery's times.
router.get('/mine', requireRole('volunteer'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT f.Fulfillment_ID, f.Scheduled_Date, f.Status,
            hh.Contact_Name, hh.Street, hh.City, hh.Postal_Code,
            d.Departure_Time, d.Arrival_Time
     FROM FULFILLMENT f, DELIVERY d, HAMPER h, HOUSEHOLD hh
     WHERE f.Fulfillment_ID = d.Fulfillment_ID
       AND f.Hamper_ID = h.Hamper_ID
       AND h.Household_ID = hh.Household_ID
       AND d.Driver_Volunteer_ID = ?
     ORDER BY f.Scheduled_Date DESC, f.Fulfillment_ID DESC`,
    [req.session.account.id],
  );
  res.json(rows);
});

router.post('/pickup', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['hamperId', 'scheduledDate', 'pickupTime', 'collectorType']);
  const { scheduledDate, pickupTime, collectorType, proxyName } = req.body;

  await pool.query('CALL sp_create_pickup(?, ?, ?, ?, ?)', [
    parseId(req.body.hamperId, 'hamper ID'),
    scheduledDate,
    pickupTime,
    collectorType,
    proxyName,
  ]);
  res.status(201).json({ ok: true });
});

router.post('/delivery', requireRole('staff'), async (req, res) => {
  requireFields(req.body, ['hamperId', 'scheduledDate', 'departureTime']);
  const { scheduledDate, departureTime, arrivalTime, driverStaffId, driverVolunteerId } = req.body;

  // sp_create_delivery checks that exactly one driver is given.
  await pool.query('CALL sp_create_delivery(?, ?, ?, ?, ?, ?)', [
    parseId(req.body.hamperId, 'hamper ID'),
    scheduledDate,
    departureTime,
    arrivalTime,
    driverStaffId == null ? null : parseId(driverStaffId, 'driver staff ID'),
    driverVolunteerId == null ? null : parseId(driverVolunteerId, 'driver volunteer ID'),
  ]);
  res.status(201).json({ ok: true });
});

router.patch('/:id/pickup', requireRole('staff'), async (req, res) => {
  const fulfillmentId = parseId(req.params.id, 'fulfillment ID');
  requireFields(req.body, ['status']);

  await pool.query('CALL sp_record_pickup(?, ?)', [fulfillmentId, req.body.status]);
  res.json({ ok: true });
});

router.patch('/:id/delivery', requireRole('staff', 'volunteer'), async (req, res) => {
  const fulfillmentId = parseId(req.params.id, 'fulfillment ID');
  requireFields(req.body, ['status']);

  const { account } = req.session;
  if (account.role === 'volunteer') {
    // A volunteer records only the deliveries they drive.
    const [rows] = await pool.query(
      'SELECT Fulfillment_ID FROM DELIVERY WHERE Fulfillment_ID = ? AND Driver_Volunteer_ID = ?',
      [fulfillmentId, account.id],
    );
    if (rows.length === 0) throw new HttpError(404, 'Delivery not found');
  }

  await pool.query('CALL sp_record_delivery(?, ?, ?)', [
    fulfillmentId,
    req.body.status,
    req.body.arrivalTime,
  ]);
  res.json({ ok: true });
});

export default router;
