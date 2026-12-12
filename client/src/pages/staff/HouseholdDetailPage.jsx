import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function HouseholdDetailPage() {
  const { id } = useParams();
  const {
    data: household,
    error: householdError,
    loading: householdLoading,
  } = useApi(`/households/${id}`);
  const {
    data: needs,
    error: needsError,
    loading: needsLoading,
    reload: reloadNeeds,
  } = useApi(`/households/${id}/needs`);
  const { data: catalog, error: catalogError } = useApi('/lookups/dietary-needs');

  const [needName, setNeedName] = useState('');
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const assignedNames = new Set((needs ?? []).map((need) => need.Need_Name));
  const availableNeeds = catalog?.filter((need) => !assignedNames.has(need.Need_Name));

  async function addNeed(event) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.post(`/households/${id}/needs`, { needName });
      setNeedName('');
      setSuccess(`${needName} added.`);
      reloadNeeds();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function removeNeed(name) {
    setSubmitError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.delete(`/households/${id}/needs/${encodeURIComponent(name)}`);
      setSuccess(`${name} removed.`);
      reloadNeeds();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <p>
        <Link to="/staff/households">Back to households</Link>
      </p>

      {householdError && <p className="error">{householdError.message}</p>}
      {householdLoading && !household && <p>Loading household...</p>}

      {household && (
        <>
          <h1>{household.Contact_Name}</h1>
          <p>Household #{household.Household_ID}</p>
          <p>
            Phone: {household.Phone ?? '—'} | Email: {household.Email ?? '—'}
          </p>
          <p>
            Address: {household.Street ?? '—'}, {household.City ?? '—'}{' '}
            {household.Postal_Code ?? ''}
          </p>
          <p>
            Registered: {household.Registration_Date ?? '—'} | Size:{' '}
            {household.Household_Size ?? '—'} | Duplicate:{' '}
            {household.Duplicate_Flag ? 'Yes' : 'No'}
          </p>

          <h2>Dietary needs</h2>
          {needsError && <p className="error">{needsError.message}</p>}
          {catalogError && <p className="error">{catalogError.message}</p>}
          {needsLoading && !needs && <p>Loading dietary needs...</p>}
          {needs && needs.length === 0 && <p>No dietary needs assigned.</p>}
          {needs && needs.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>Need</th>
                  <th>Type</th>
                  <th>Remove</th>
                </tr>
              </thead>
              <tbody>
                {needs.map((need) => (
                  <tr key={need.Need_Name}>
                    <td>{need.Need_Name}</td>
                    <td>{need.Need_Type ?? '—'}</td>
                    <td>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => removeNeed(need.Need_Name)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {needs &&
            catalog &&
            (availableNeeds.length > 0 ? (
              <form onSubmit={addNeed}>
                <label>
                  Add a dietary need
                  <select
                    value={needName}
                    onChange={(event) => setNeedName(event.target.value)}
                    required
                  >
                    <option value="">Select a need</option>
                    {availableNeeds.map((need) => (
                      <option key={need.Need_Name} value={need.Need_Name}>
                        {need.Need_Name}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" disabled={submitting}>
                  Add need
                </button>
              </form>
            ) : (
              <p>All dietary needs are assigned.</p>
            ))}

          {submitError && <p className="error">{submitError}</p>}
          {success && <p className="success">{success}</p>}
        </>
      )}
    </section>
  );
}
