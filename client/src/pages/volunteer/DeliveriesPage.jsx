import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function DeliveriesPage() {
  const { data: deliveries, error: listError, loading, reload } = useApi('/fulfillments/mine');

  const [arrivalTimes, setArrivalTimes] = useState({}); // Fulfillment_ID -> arrival time
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function recordOutcome(id, status) {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.patch(`/fulfillments/${id}/delivery`, {
        status,
        arrivalTime: arrivalTimes[id] || null,
      });
      setSuccess(`Delivery ${id} marked ${status}.`);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1>My deliveries</h1>

      {listError && <p className="error">{listError.message}</p>}
      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}
      {loading && !deliveries && <p>Loading deliveries...</p>}
      {deliveries && deliveries.length === 0 && <p>No deliveries assigned to you.</p>}

      {deliveries && deliveries.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Delivery</th>
              <th>Scheduled date</th>
              <th>Status</th>
              <th>Household</th>
              <th>Address</th>
              <th>Departure time</th>
              <th>Arrival time</th>
              <th>Record outcome</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((delivery) => (
              <tr key={delivery.Fulfillment_ID}>
                <td>{delivery.Fulfillment_ID}</td>
                <td>{delivery.Scheduled_Date ?? '—'}</td>
                <td>{delivery.Status}</td>
                <td>{delivery.Contact_Name}</td>
                <td>
                  {delivery.Street}, {delivery.City} {delivery.Postal_Code}
                </td>
                <td>{delivery.Departure_Time ?? '—'}</td>
                <td>{delivery.Arrival_Time ?? '—'}</td>
                <td>
                  {delivery.Status === 'Scheduled' && (
                    <>
                      <input
                        type="time"
                        aria-label="Arrival time"
                        value={arrivalTimes[delivery.Fulfillment_ID] ?? ''}
                        onChange={(event) =>
                          setArrivalTimes({
                            ...arrivalTimes,
                            [delivery.Fulfillment_ID]: event.target.value,
                          })
                        }
                      />{' '}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => recordOutcome(delivery.Fulfillment_ID, 'Succeeded')}
                      >
                        Succeeded
                      </button>{' '}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => recordOutcome(delivery.Fulfillment_ID, 'Failed')}
                      >
                        Failed
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
