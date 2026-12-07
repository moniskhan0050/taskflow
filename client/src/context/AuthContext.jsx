import { createContext, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only block rendering while a saved session is being verified.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    const handleLogout = () => setUser(null);
    window.addEventListener('auth:logout', handleLogout);

    if (localStorage.getItem(TOKEN_KEY)) {
      api
        .get('/auth/me')
        .then(({ data }) => setUser(data.user))
        .catch(() => localStorage.removeItem(TOKEN_KEY))
        .finally(() => setLoading(false));
    }
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  const authenticate = async (path, credentials) => {
    const { data } = await api.post(path, credentials);
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  };

  const value = {
    user,
    loading,
    login: (credentials) => authenticate('/auth/login', credentials),
    register: (details) => authenticate('/auth/register', details),
    logout: () => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    },
    updateUser: setUser,
    // After a password change the server signs out older tokens and hands back a fresh one.
    replaceToken: (token) => localStorage.setItem(TOKEN_KEY, token),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
