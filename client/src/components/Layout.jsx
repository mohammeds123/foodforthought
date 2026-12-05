import { Link, Outlet } from 'react-router-dom';

export default function Layout() {
  return (
    <>
      <header className="app-header">
        <Link to="/" className="app-name">
          FoodForThought
        </Link>
        {/* #5 fills this with the signed-in role's pages and a Sign out button. */}
        <nav className="app-nav" aria-label="Main" />
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </>
  );
}
