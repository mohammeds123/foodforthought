import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

const EMPTY_LOT = {
  itemId: '',
  locationId: '',
  quantity: '',
  expiryDate: '',
};

export default function DonationDetailPage() {
  const { id } = useParams();
  const { data: lots, error, loading, reload } = useApi(`/donations/${id}/lots`);
  const { data: items, error: itemsError } = useApi('/lookups/food-items');
  const { data: locations, error: locationsError } = useApi('/lookups/locations');

  const [lot, setLot] = useState(EMPTY_LOT);
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function addLot(event) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.post(`/donations/${id}/lots`, {
        itemId: Number(lot.itemId),
        locationId: Number(lot.locationId),
        quantity: Number(lot.quantity),
        expiryDate: lot.expiryDate,
      });
      setLot(EMPTY_LOT);
      setSuccess('Inventory lot added.');
      reload();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <p>
        <Link to="/staff/donations">Back to donations</Link>
      </p>
      <h1>Donation #{id}</h1>

      <h2>Inventory lots</h2>
      {error && <p className="error">{error.message}</p>}
      {loading && !lots && <p>Loading lots...</p>}
      {lots && lots.length === 0 && <p>No inventory lots added yet.</p>}
      {lots && lots.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Lot line</th>
              <th>Item</th>
              <th>Category</th>
              <th>Storage location</th>
              <th>Quantity</th>
              <th>Expiry date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {lots.map((row) => (
              <tr key={row.Lot_Line_No}>
                <td>{row.Lot_Line_No}</td>
                <td>{row.Item_Name}</td>
                <td>{row.Food_Category ?? '—'}</td>
                <td>{row.Location_Name}</td>
                <td>{row.Quantity_On_Hand}</td>
                <td>{row.Expiry_Date ?? '—'}</td>
                <td>{row.Lot_Status ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Add inventory lot</h2>
      <form onSubmit={addLot}>
        <label>
          Food item
          <select
            value={lot.itemId}
            onChange={(event) => setLot({ ...lot, itemId: event.target.value })}
            required
          >
            <option value="">Select an item</option>
            {items?.map((item) => (
              <option key={item.Item_ID} value={item.Item_ID}>
                {item.Item_Name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Storage location
          <select
            value={lot.locationId}
            onChange={(event) => setLot({ ...lot, locationId: event.target.value })}
            required
          >
            <option value="">Select a location</option>
            {locations?.map((location) => (
              <option key={location.Location_ID} value={location.Location_ID}>
                {location.Location_Name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quantity
          <input
            type="number"
            min="0"
            value={lot.quantity}
            onChange={(event) => setLot({ ...lot, quantity: event.target.value })}
            required
          />
        </label>
        <label>
          Expiry date
          <input
            type="date"
            value={lot.expiryDate}
            onChange={(event) => setLot({ ...lot, expiryDate: event.target.value })}
            required
          />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Adding...' : 'Add lot'}
        </button>
        {itemsError && <p className="error">{itemsError.message}</p>}
        {locationsError && <p className="error">{locationsError.message}</p>}
        {submitError && <p className="error">{submitError}</p>}
        {success && <p className="success">{success}</p>}
      </form>
    </section>
  );
}
