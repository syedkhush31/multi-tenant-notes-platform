// Holds the logged-in user (and their organisation's plan/usage) for the whole app.
// NOTE: hiding buttons by role is only for convenience; the backend enforces
// permissions and tenant isolation on every request.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken, clearToken, setUnauthorizedHandler } from '../api/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [org, setOrg] = useState(null); // { name, plan, noteCount, noteLimit } for the sidebar
  const [loading, setLoading] = useState(!!getToken()); // true while checking a saved token

  const logout = useCallback(() => { clearToken(); setUser(null); setOrg(null); }, []);

  // Re-fetch the current user (e.g. after changing the password clears mustChangePassword).
  const refreshUser = useCallback(() => api('/auth/me').then(setUser), []);

  // Re-fetch plan + note usage. Pages call this after notes change.
  const refreshOrg = useCallback(
    () => api('/organisation').then(setOrg).catch(() => {}),
    []
  );

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!getToken()) return;
    api('/auth/me').then(setUser).catch(logout).finally(() => setLoading(false));
  }, [logout]);

  // Whenever a user is signed in, load their organisation.
  useEffect(() => { if (user) refreshOrg(); }, [user, refreshOrg]);

  // Used by both login and signup: save the token and the user.
  const handleAuth = (data) => { setToken(data.token); setUser(data.user); return data.user; };

  const login = async (email, password) =>
    handleAuth(await api('/auth/login', { method: 'POST', body: { email, password } }));

  const signup = async (form) =>
    handleAuth(await api('/auth/signup', { method: 'POST', body: form }));

  return (
    <AuthContext.Provider value={{ user, org, loading, login, signup, logout, refreshOrg, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
