import { Link, useParams } from 'react-router-dom';
import { useApi } from '../../api/useApi.js';
import { useAuth } from '../../context/useAuth.js';

export default function HamperDetailPage() {
  const { id } = useParams();
  const { account } = useAuth();
  const { data, error, loading } = useApi(`/hampers/${id}`);

  return (
    <section>
      <p>
        <Link to={`/${account.role}/hampers`}>Back to hampers</Link>
      </p>

      {error && <p className="error">{error.message}</p>}
      {loading && !data && <p>Loading packing list...</p>}

      {data && (
        <>
          <h1>Hamper #{data.hamper.Hamper_ID}</h1>
          <p>
            Build date: {data.hamper.Build_Date} | Household: {data.hamper.Contact_Name} | Built by:{' '}
            {data.hamper.Staff_Name}
          </p>

          <h2>Packing list</h2>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Donation</th>
                <th>Lot line</th>
                <th>Storage location</th>
                <th>Quantity taken</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={`${item.Donation_ID}-${item.Lot_Line_No}`}>
                  <td>{item.Item_Name}</td>
                  <td>{item.Food_Category ?? '—'}</td>
                  <td>{item.Donation_ID}</td>
                  <td>{item.Lot_Line_No}</td>
                  <td>{item.Location_Name}</td>
                  <td>{item.Quantity_Taken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
