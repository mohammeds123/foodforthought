import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireRole from './components/RequireRole.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { portalRoutes } from './pages/portalRoutes.js';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            {/* /login sends someone who is already signed in on to their own home page. */}
            <Route index element={<Navigate to="/login" replace />} />
            <Route path="login" element={<LoginPage />} />

            {/* One section per role: /staff, /volunteer, /household, /donor. */}
            {Object.entries(portalRoutes).map(([role, routes]) => (
              <Route key={role} path={role} element={<RequireRole role={role} />}>
                <Route index element={<HomePage />} />
                {routes.map((route) => (
                  <Route key={route.path} path={route.path} element={route.element} />
                ))}
              </Route>
            ))}

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
