import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

// Wraps a role's pages. The server checks the role again on every request; this only
// keeps people on pages that will work for them.
export default function RequireRole({ role }) {
  const { account } = useAuth();
  if (!account) return <Navigate to="/login" replace />;
  if (account.role !== role) return <Navigate to={`/${account.role}`} replace />;
  return <Outlet />;
}
