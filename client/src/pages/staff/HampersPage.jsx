import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';
import { useAuth } from '../../context/useAuth.js';

export default function HampersPage() {
  const { account } = useAuth();
  const isVolunteer = account.role === 'volunteer';

  const { data: hampers, error: listError, loading, reload } = useApi('/hampers');
  const { data: households, error: householdsError } = useApi('/lookups/households');
  const { data: staffMembers, error: staffError } = useApi('/lookups/staff');
  const lookupError = householdsError || (isVolunteer ? staffError : null);

  const [householdId, setHouseholdId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const body = { householdId: Number(householdId) };
      if (isVolunteer) body.staffId = Number(staffId);
      await api.post('/hampers', body);
      setHouseholdId('');
      setStaffId('');
      setSuccess('Hamper built.');
      reload();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1>Hampers</h1>

      <h2>Build hamper</h2>
      <form onSubmit={handleSubmit}>
        <label>
          Household
          <select
            value={householdId}
            onChange={(event) => setHouseholdId(event.target.value)}
            required
          >
            <option value="">Select a household</option>
            {households?.map((hh) => (
              <option key={hh.Household_ID} value={hh.Household_ID}>
                {hh.Contact_Name}
              </option>
            ))}
          </select>
        </label>

        {isVolunteer && (
          <label>
            Supervising staff
            <select
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
              required
            >
              <option value="">Select a staff member</option>
              {staffMembers?.map((member) => (
                <option key={member.Staff_ID} value={member.Staff_ID}>
                  {member.Staff_Name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Building...' : 'Build hamper'}
        </button>
        {lookupError && <p className="error">{lookupError.message}</p>}
        {submitError && <p className="error">{submitError}</p>}
        {success && <p className="success">{success}</p>}
      </form>

      <h2>Built hampers</h2>
      {listError && <p className="error">{listError.message}</p>}
      {loading && !hampers && <p>Loading hampers...</p>}
      {hampers && hampers.length === 0 && <p>No hampers built yet.</p>}
      {hampers && hampers.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Hamper</th>
              <th>Build date</th>
              <th>Household</th>
              <th>Built by</th>
              <th>Items</th>
              <th>Packing list</th>
            </tr>
          </thead>
          <tbody>
            {hampers.map((hamper) => (
              <tr key={hamper.Hamper_ID}>
                <td>{hamper.Hamper_ID}</td>
                <td>{hamper.Build_Date}</td>
                <td>{hamper.Contact_Name}</td>
                <td>{hamper.Staff_Name}</td>
                <td>{hamper.Item_Count}</td>
                <td>
                  <Link to={`/${account.role}/hampers/${hamper.Hamper_ID}`}>View packing list</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
