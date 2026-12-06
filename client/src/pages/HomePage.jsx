import { useAuth } from '../context/useAuth.js';

// The first page of every portal: /staff, /volunteer, /household and /donor.
export default function HomePage() {
  const { account } = useAuth();

  return (
    <section>
      <h1>Home</h1>
      <p>
        Signed in as {account.name} ({account.role})
      </p>
    </section>
  );
}
