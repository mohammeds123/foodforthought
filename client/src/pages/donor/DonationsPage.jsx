import { Link } from 'react-router-dom';
import { useApi } from '../../api/useApi.js';

export default function DonationsPage() {
  const { data: donations, error, loading } = useApi('/donations/mine');

  return (
    <section>
      <h1>My donations</h1>

      {error && <p className="error">{error.message}</p>}
      {loading && !donations && <p>Loading donations...</p>}
      {donations && donations.length === 0 && <p>No donations yet.</p>}

      {donations && donations.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Donation</th>
              <th>Date received</th>
              <th>Type</th>
              <th>Fund amount</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {donations.map((donation) => (
              <tr key={donation.Donation_ID}>
                <td>{donation.Donation_ID}</td>
                <td>{donation.Date_Received ?? '—'}</td>
                <td>{donation.Donation_Type ?? '—'}</td>
                <td>{donation.Fund_Amount ?? '—'}</td>
                <td>
                  <Link to={`/donor/donations/${donation.Donation_ID}`}>View details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
