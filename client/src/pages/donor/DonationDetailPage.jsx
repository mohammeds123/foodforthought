import { Link, useParams } from 'react-router-dom';
import { useApi } from '../../api/useApi.js';
import InventoryLotTable from '../../components/InventoryLotTable.jsx';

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
      {lots && lots.length > 0 && <InventoryLotTable lots={lots} />}
    </section>
  );
}
