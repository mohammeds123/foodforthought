import { useApi } from '../api/useApi.js';

// The home page until sign-in exists; #5 replaces it with the role portals.
export default function WelcomePage() {
  const health = useApi('/health');

  return (
    <section>
      <h1>Welcome to FoodForThought</h1>
      <p>Staff, volunteers, households and donors each get their own portal after signing in.</p>
      {health.loading && <p>Checking the server...</p>}
      {!health.loading && health.error && <p className="error">Server: {health.error.message}</p>}
      {!health.loading && health.data && <p className="success">Server: OK</p>}
    </section>
  );
}
