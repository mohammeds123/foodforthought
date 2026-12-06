import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

export default function LoginPage() {
  const { account, login } = useAuth();
  const [role, setRole] = useState('staff');
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);

  // Already signed in (or just signed in): go to the role's home page.
  if (account) return <Navigate to={`/${account.role}`} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    try {
      await login(role, email);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <h1>Sign in</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Role
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="staff">Staff</option>
            <option value="volunteer">Volunteer</option>
            <option value="household">Household</option>
            <option value="donor">Donor</option>
          </select>
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <button type="submit">Sign in</button>
        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}
