import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

const EMPTY_FORM = {
  contactName: '',
  phone: '',
  email: '',
  street: '',
  city: '',
  postalCode: '',
  householdSize: '',
};

export default function HouseholdsPage() {
  const { data: households, error: listError, loading, reload } = useApi('/households');

  const [form, setForm] = useState(EMPTY_FORM);
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.post('/households', {
        contactName: form.contactName,
        phone: form.phone || null,
        email: form.email || null,
        street: form.street || null,
        city: form.city || null,
        postalCode: form.postalCode || null,
        householdSize: form.householdSize === '' ? null : Number(form.householdSize),
      });
      setForm(EMPTY_FORM);
      setSuccess('Household registered.');
      reload();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1>Households</h1>

      <h2>Register household</h2>
      <form onSubmit={handleSubmit}>
        <label>
          Contact name
          <input
            name="contactName"
            value={form.contactName}
            onChange={change}
            maxLength={100}
            required
          />
        </label>
        <label>
          Phone
          <input name="phone" type="tel" value={form.phone} onChange={change} maxLength={15} />
        </label>
        <label>
          Email
          <input name="email" type="email" value={form.email} onChange={change} maxLength={100} />
        </label>
        <label>
          Street
          <input name="street" value={form.street} onChange={change} maxLength={255} />
        </label>
        <label>
          City
          <input name="city" value={form.city} onChange={change} maxLength={100} />
        </label>
        <label>
          Postal code
          <input name="postalCode" value={form.postalCode} onChange={change} maxLength={10} />
        </label>
        <label>
          Household size
          <input
            name="householdSize"
            type="number"
            min="1"
            value={form.householdSize}
            onChange={change}
          />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Registering...' : 'Register household'}
        </button>
        {submitError && <p className="error">{submitError}</p>}
        {success && <p className="success">{success}</p>}
      </form>

      <h2>Registered households</h2>
      {listError && <p className="error">{listError.message}</p>}
      {loading && !households && <p>Loading households...</p>}
      {households && households.length === 0 && <p>No households registered yet.</p>}
      {households && households.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>City</th>
              <th>Size</th>
              <th>Registered</th>
              <th>Duplicate</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {households.map((household) => (
              <tr key={household.Household_ID}>
                <td>{household.Household_ID}</td>
                <td>{household.Contact_Name}</td>
                <td>{household.Phone ?? '—'}</td>
                <td>{household.Email ?? '—'}</td>
                <td>{household.City ?? '—'}</td>
                <td>{household.Household_Size ?? '—'}</td>
                <td>{household.Registration_Date ?? '—'}</td>
                <td>{household.Duplicate_Flag ? 'Yes' : 'No'}</td>
                <td>
                  <Link to={`/staff/households/${household.Household_ID}`}>View details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
