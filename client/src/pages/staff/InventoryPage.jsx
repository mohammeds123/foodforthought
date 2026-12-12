import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

const STATUSES = ['Available', 'Depleted', 'Expired'];

function lotKey(lot) {
  return `${lot.Donation_ID}-${lot.Lot_Line_No}`;
}

export default function InventoryPage() {
  const {
    data: lowStock,
    error: lowStockError,
    loading: lowStockLoading,
    reload: reloadLowStock,
  } = useApi('/inventory/low-stock');
  const {
    data: expiring,
    error: expiringError,
    loading: expiringLoading,
    reload: reloadExpiring,
  } = useApi('/inventory/expiring');
  const {
    data: lots,
    error: lotsError,
    loading: lotsLoading,
    reload: reloadLots,
  } = useApi('/inventory/lots');

  const [saving, setSaving] = useState(null);
  const [statusError, setStatusError] = useState(null);

  async function changeStatus(lot, lotStatus) {
    const key = lotKey(lot);
    setStatusError(null);
    setSaving(key);
    try {
      await api.patch(`/inventory/lots/${lot.Donation_ID}/${lot.Lot_Line_No}`, { lotStatus });
    } catch (err) {
      setStatusError(err.message);
    } finally {
      setSaving(null);
      // A status change can move a lot in or out of the other two lists.
      reloadLots();
      reloadExpiring();
      reloadLowStock();
    }
  }

  return (
    <section>
      <h1>Inventory</h1>

      <h2>Low stock</h2>
      {lowStockError && <p className="error">{lowStockError.message}</p>}
      {lowStockLoading && !lowStock && <p>Loading low stock...</p>}
      {lowStock && lowStock.length === 0 && <p>No items below threshold</p>}
      {lowStock && lowStock.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Threshold</th>
              <th>On hand</th>
            </tr>
          </thead>
          <tbody>
            {lowStock.map((row) => (
              <tr key={row.Item_ID}>
                <td>{row.Item_Name}</td>
                <td>{row.Food_Category ?? '—'}</td>
                <td>{row.Low_Stock_Threshold}</td>
                <td>{row.Quantity_On_Hand}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Expiring in the next 7 days</h2>
      {expiringError && <p className="error">{expiringError.message}</p>}
      {expiringLoading && !expiring && <p>Loading expiring lots...</p>}
      {expiring && expiring.length === 0 && <p>No lots expiring in the next 7 days.</p>}
      {expiring && expiring.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Lot</th>
              <th>Item</th>
              <th>Category</th>
              <th>Location</th>
              <th>Quantity</th>
              <th>Expiry</th>
            </tr>
          </thead>
          <tbody>
            {expiring.map((lot) => (
              <tr key={lotKey(lot)}>
                <td>
                  {lot.Donation_ID}-{lot.Lot_Line_No}
                </td>
                <td>{lot.Item_Name}</td>
                <td>{lot.Food_Category ?? '—'}</td>
                <td>{lot.Location_Name}</td>
                <td>{lot.Quantity_On_Hand}</td>
                <td>{lot.Expiry_Date ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>All lots</h2>
      {lotsError && <p className="error">{lotsError.message}</p>}
      {statusError && <p className="error">{statusError}</p>}
      {lotsLoading && !lots && <p>Loading lots...</p>}
      {lots && lots.length === 0 && <p>No inventory lots.</p>}
      {lots && lots.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Lot</th>
              <th>Item</th>
              <th>Category</th>
              <th>Location</th>
              <th>Quantity</th>
              <th>Expiry</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {lots.map((lot) => {
              const key = lotKey(lot);
              return (
                <tr key={key}>
                  <td>
                    {lot.Donation_ID}-{lot.Lot_Line_No}
                  </td>
                  <td>{lot.Item_Name}</td>
                  <td>{lot.Food_Category ?? '—'}</td>
                  <td>{lot.Location_Name}</td>
                  <td>{lot.Quantity_On_Hand}</td>
                  <td>{lot.Expiry_Date ?? '—'}</td>
                  <td>
                    <select
                      value={lot.Lot_Status ?? ''}
                      disabled={saving === key}
                      onChange={(event) => changeStatus(lot, event.target.value)}
                    >
                      <option value="" disabled>
                        —
                      </option>
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
