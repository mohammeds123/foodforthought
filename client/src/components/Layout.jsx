import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import { portalRoutes } from '../pages/portalRoutes.js';

export default function Layout() {
  const { account, logout } = useAuth();

  return (
    <>
      <header className="app-header">
        <Link to="/" className="app-name">
          FoodForThought
        </Link>
        {account && (
          <nav className="app-nav" aria-label="Main">
            {portalRoutes[account.role]
              .filter((route) => route.label)
              .map((route) => (
                <NavLink key={route.path} to={`/${account.role}/${route.path}`}>
                  {route.label}
                </NavLink>
              ))}
            <button type="button" onClick={logout}>
              Sign out
            </button>
          </nav>
        )}
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </>
  );
}
