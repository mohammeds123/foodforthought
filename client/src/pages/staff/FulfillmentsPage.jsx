import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function FulfillmentsPage() {
  const { data: attempts, error: listError, loading, reload } = useApi('/fulfillments');
  const { data: hampers, error: hampersError } = useApi('/hampers');
  const { data: staffMembers, error: staffError } = useApi('/lookups/staff');
  const { data: volunteers, error: volunteersError } = useApi('/lookups/volunteers');
  const lookupError = hampersError || staffError || volunteersError;

  const [pickup, setPickup] = useState({
    hamperId: '',
    scheduledDate: '',
    pickupTime: '',
    collectorType: 'Household',
    proxyName: '',
  });
  const [delivery, setDelivery] = useState({
    hamperId: '',
    scheduledDate: '',
    departureTime: '',
    arrivalTime: '',
    driver: '', // 'staff:<id>' or 'volunteer:<id>'
  });
  const [arrivalTimes, setArrivalTimes] = useState({}); // Fulfillment_ID -> arrival time
  // The last action's outcome, shown next to the form or table it came from.
  const [result, setResult] = useState({ area: null, error: null, success: null });
  const [submitting, setSubmitting] = useState(false);

  async function run(area, action, message) {
    setResult({ area, error: null, success: null });
    setSubmitting(true);
    try {
      await action();
      setResult({ area, error: null, success: message });
      reload();
      return true;
    } catch (err) {
      setResult({ area, error: err.message, success: null });
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  function messages(area) {
    if (result.area !== area) return null;
    return (
      <>
        {result.error && <p className="error">{result.error}</p>}
        {result.success && <p className="success">{result.success}</p>}
      </>
    );
  }

  async function schedulePickup(event) {
    event.preventDefault();
    const isProxy = pickup.collectorType === 'Proxy';
    const done = await run(
      'pickup',
      () =>
        api.post('/fulfillments/pickup', {
          hamperId: Number(pickup.hamperId),
          scheduledDate: pickup.scheduledDate,
          pickupTime: pickup.pickupTime,
          collectorType: pickup.collectorType,
          proxyName: isProxy ? pickup.proxyName : null,
        }),
      'Pickup scheduled.',
    );
    if (done) {
      setPickup({ ...pickup, hamperId: '', proxyName: '' });
    }
  }

  async function scheduleDelivery(event) {
    event.preventDefault();
    const [driverRole, driverId] = delivery.driver.split(':');
    const done = await run(
      'delivery',
      () =>
        api.post('/fulfillments/delivery', {
          hamperId: Number(delivery.hamperId),
          scheduledDate: delivery.scheduledDate,
          departureTime: delivery.departureTime,
          arrivalTime: delivery.arrivalTime || null,
          driverStaffId: driverRole === 'staff' ? Number(driverId) : null,
          driverVolunteerId: driverRole === 'volunteer' ? Number(driverId) : null,
        }),
      'Delivery scheduled.',
    );
    if (done) {
      setDelivery({ ...delivery, hamperId: '', arrivalTime: '', driver: '' });
    }
  }

  function recordOutcome(attempt, status) {
    const id = attempt.Fulfillment_ID;
    const action =
      attempt.Fulfillment_Type === 'Pickup'
        ? () => api.patch(`/fulfillments/${id}/pickup`, { status })
        : () =>
            api.patch(`/fulfillments/${id}/delivery`, {
              status,
              arrivalTime: arrivalTimes[id] || null,
            });
    run('attempts', action, `${attempt.Fulfillment_Type} ${id} marked ${status}.`);
  }

  const hamperOptions = hampers?.map((hamper) => (
    <option key={hamper.Hamper_ID} value={hamper.Hamper_ID}>
      #{hamper.Hamper_ID} {hamper.Contact_Name} ({hamper.Build_Date})
    </option>
  ));

  return (
    <section>
      <h1>Fulfillments</h1>
      {lookupError && <p className="error">{lookupError.message}</p>}

      <h2>Schedule pickup</h2>
      <form onSubmit={schedulePickup}>
        <label>
          Hamper
          <select
            value={pickup.hamperId}
            onChange={(event) => setPickup({ ...pickup, hamperId: event.target.value })}
            required
          >
            <option value="">Select a hamper</option>
            {hamperOptions}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            value={pickup.scheduledDate}
            onChange={(event) => setPickup({ ...pickup, scheduledDate: event.target.value })}
            required
          />
        </label>
        <label>
          Time
          <input
            type="time"
            value={pickup.pickupTime}
            onChange={(event) => setPickup({ ...pickup, pickupTime: event.target.value })}
            required
          />
        </label>
        <label>
          Collected by
          <select
            value={pickup.collectorType}
            onChange={(event) => setPickup({ ...pickup, collectorType: event.target.value })}
          >
            <option value="Household">Household</option>
            <option value="Proxy">Proxy</option>
          </select>
        </label>
        {pickup.collectorType === 'Proxy' && (
          <label>
            Proxy name
            <input
              value={pickup.proxyName}
              onChange={(event) => setPickup({ ...pickup, proxyName: event.target.value })}
              maxLength={100}
              required
            />
          </label>
        )}
        <button type="submit" disabled={submitting}>
          Schedule pickup
        </button>
        {messages('pickup')}
      </form>

      <h2>Schedule delivery</h2>
      <form onSubmit={scheduleDelivery}>
        <label>
          Hamper
          <select
            value={delivery.hamperId}
            onChange={(event) => setDelivery({ ...delivery, hamperId: event.target.value })}
            required
          >
            <option value="">Select a hamper</option>
            {hamperOptions}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            value={delivery.scheduledDate}
            onChange={(event) => setDelivery({ ...delivery, scheduledDate: event.target.value })}
            required
          />
        </label>
        <label>
          Departure time
          <input
            type="time"
            value={delivery.departureTime}
            onChange={(event) => setDelivery({ ...delivery, departureTime: event.target.value })}
            required
          />
        </label>
        <label>
          Arrival time (optional)
          <input
            type="time"
            value={delivery.arrivalTime}
            onChange={(event) => setDelivery({ ...delivery, arrivalTime: event.target.value })}
          />
        </label>
        <label>
          Driver
          <select
            value={delivery.driver}
            onChange={(event) => setDelivery({ ...delivery, driver: event.target.value })}
            required
          >
            <option value="">Select a driver</option>
            <optgroup label="Staff">
              {staffMembers?.map((member) => (
                <option key={member.Staff_ID} value={`staff:${member.Staff_ID}`}>
                  {member.Staff_Name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Volunteers">
              {volunteers?.map((volunteer) => (
                <option key={volunteer.Volunteer_ID} value={`volunteer:${volunteer.Volunteer_ID}`}>
                  {volunteer.Volunteer_Name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button type="submit" disabled={submitting}>
          Schedule delivery
        </button>
        {messages('delivery')}
      </form>

      <h2>Attempts</h2>
      {listError && <p className="error">{listError.message}</p>}
      {messages('attempts')}
      {loading && !attempts && <p>Loading attempts...</p>}
      {attempts && attempts.length === 0 && <p>No pickups or deliveries scheduled yet.</p>}
      {attempts && attempts.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Type</th>
              <th>Status</th>
              <th>Scheduled date</th>
              <th>Hamper</th>
              <th>Household</th>
              <th>Pickup or departure time</th>
              <th>Arrival time</th>
              <th>Collected by or driver</th>
              <th>Record outcome</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((attempt) => (
              <tr key={attempt.Fulfillment_ID}>
                <td>{attempt.Fulfillment_ID}</td>
                <td>{attempt.Fulfillment_Type}</td>
                <td>{attempt.Status}</td>
                <td>{attempt.Scheduled_Date ?? '—'}</td>
                <td>{attempt.Hamper_ID}</td>
                <td>{attempt.Contact_Name}</td>
                <td>{attempt.Pickup_Time ?? attempt.Departure_Time ?? '—'}</td>
                <td>{attempt.Arrival_Time ?? '—'}</td>
                <td>
                  {attempt.Proxy_Name
                    ? `${attempt.Collector_Type}: ${attempt.Proxy_Name}`
                    : (attempt.Collector_Type ?? attempt.Driver_Name ?? '—')}
                </td>
                <td>
                  {attempt.Status === 'Scheduled' && (
                    <>
                      {attempt.Fulfillment_Type === 'Delivery' && (
                        <input
                          type="time"
                          aria-label="Arrival time"
                          value={arrivalTimes[attempt.Fulfillment_ID] ?? ''}
                          onChange={(event) =>
                            setArrivalTimes({
                              ...arrivalTimes,
                              [attempt.Fulfillment_ID]: event.target.value,
                            })
                          }
                        />
                      )}{' '}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => recordOutcome(attempt, 'Succeeded')}
                      >
                        Succeeded
                      </button>{' '}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => recordOutcome(attempt, 'Failed')}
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
