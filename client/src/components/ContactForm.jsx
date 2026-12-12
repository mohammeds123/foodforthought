import { useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../api/useApi.js';

// The signed-in account's contact form. `fields` lists the editable columns:
// { name, column, label, type, maxLength }.
export default function ContactForm({ path, nameColumn, nameLabel, fields }) {
  const { data: me, error, loading, reload } = useApi(path);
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
      await api.patch(
        path,
        Object.fromEntries(fields.map((field) => [field.name, form.get(field.name)])),
      );
      setSuccess('Contact information saved.');
      reload();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <p className="error">{error.message}</p>}
      {loading && !me && <p>Loading contact info...</p>}

      {me && (
        <>
          <p>
            {nameLabel}: {me[nameColumn]}
          </p>
          <form onSubmit={handleSubmit}>
            {fields.map((field) => (
              <label key={field.name}>
                {field.label}
                <input
                  name={field.name}
                  type={field.type}
                  defaultValue={me[field.column] ?? ''}
                  maxLength={field.maxLength}
                />
              </label>
            ))}
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            {submitError && <p className="error">{submitError}</p>}
            {success && <p className="success">{success}</p>}
          </form>
        </>
      )}
    </>
  );
}
