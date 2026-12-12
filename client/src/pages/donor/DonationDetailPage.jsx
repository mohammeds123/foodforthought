import { Link, useParams } from 'react-router-dom';
import { useApi } from '../../api/useApi.js';

export default function DonationDetailPage() {
  const { id } = useParams();
  const { data: lots, error, loading } = useApi(`/donations/${id}/lots`);

  return (
    <section>
      <p>
        <Link to="/donor/donations">Back to my donations</Link>
      </p>
      <h1>Donation #{id}</h1>

      {error && <p className="error">{error.message}</p>}
      {loading && !lots && <p>Loading lots...</p>}
      {lots && lots.length === 0 && <p>No inventory lots for this donation.</p>}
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
    </section>
  );
}
