import { useApi } from '../../api/useApi.js';

export default function HampersPage() {
  const { data: hampers, error, loading } = useApi('/hampers/mine');

  return (
    <section>
      <h1>My hampers</h1>

      {error && <p className="error">{error.message}</p>}
      {loading && !hampers && <p>Loading hampers...</p>}
      {hampers && hampers.length === 0 && <p>No hampers yet.</p>}

      {hampers && hampers.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Hamper</th>
              <th>Build date</th>
              <th>Type</th>
              <th>Status</th>
              <th>Scheduled date</th>
              <th>Pickup time</th>
              <th>Departure time</th>
              <th>Arrival time</th>
            </tr>
          </thead>
          <tbody>
            {hampers.map((row, index) => (
              <tr key={`${row.Hamper_ID}-${row.Scheduled_Date ?? 'none'}-${index}`}>
                <td>{row.Hamper_ID}</td>
                <td>{row.Build_Date}</td>
                <td>{row.Fulfillment_Type ?? '—'}</td>
                <td>{row.Status ?? '—'}</td>
                <td>{row.Scheduled_Date ?? '—'}</td>
                <td>{row.Pickup_Time ?? '—'}</td>
                <td>{row.Departure_Time ?? '—'}</td>
                <td>{row.Arrival_Time ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
