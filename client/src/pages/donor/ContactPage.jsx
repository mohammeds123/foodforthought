import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function ContactPage() {
  const { data: me, error, loading, reload } = useApi('/donors/me');
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(null);
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await api.patch('/donors/me', {
        phone: form.get('phone'),
        email: form.get('email'),
      });
      setSuccess('Contact information saved.');
      reload();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h1>Contact info</h1>

      {error && <p className="error">{error.message}</p>}
      {loading && !me && <p>Loading contact info...</p>}

      {me && (
        <>
          <p>Donor name: {me.Donor_Name}</p>
          <form onSubmit={handleSubmit}>
            <label>
              Phone
              <input name="phone" type="tel" defaultValue={me.Phone ?? ''} maxLength={15} />
            </label>
            <label>
              Email
              <input name="email" type="email" defaultValue={me.Email ?? ''} maxLength={100} />
            </label>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            {submitError && <p className="error">{submitError}</p>}
            {success && <p className="success">{success}</p>}
          </form>
        </>
      )}
    </section>
  );
}
