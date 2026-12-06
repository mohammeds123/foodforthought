import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { AuthContext } from './useAuth.js';

// Knows who is signed in. Pages read it with useAuth(): { account, login, logout }.
export function AuthProvider({ children }) {
  // undefined until /auth/me answers, then the account or null (signed out).
  const [account, setAccount] = useState(undefined);

  useEffect(() => {
    api.get('/auth/me').then(setAccount, () => setAccount(null));
  }, []);

  async function login(role, email) {
    setAccount(await api.post('/auth/login', { role, email }));
  }

  async function logout() {
    // Signed out on this screen even if the server cannot be reached.
    await api.post('/auth/logout').catch(() => {});
    setAccount(null);
  }

  // Render nothing until we know who is signed in, so guarded pages never flash.
  if (account === undefined) return null;

  return <AuthContext.Provider value={{ account, login, logout }}>{children}</AuthContext.Provider>;
}
