import { createContext, useContext } from 'react';

// Filled by AuthProvider (AuthContext.jsx). Kept in its own file because a .jsx file that
// exports anything besides components breaks Vite's fast refresh.
export const AuthContext = createContext(null);

// { account, login(role, email), logout() }; account is null when signed out.
export function useAuth() {
  return useContext(AuthContext);
}
