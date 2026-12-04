import React, { useState, useEffect } from 'react';
import { AuthContext } from './useAuth';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('safetydocs_user');
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      if (!parsed.companyUuid) {
        parsed.companyUuid = 'e6365603-dd97-49d5-afbe-7df91db57573';
        parsed.companyName = parsed.companyName || 'Maxxna Energy Services';
      }
      return parsed;
    } catch (e) {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('safetydocs_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      // Validate or sync profile
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.ok ? res.json() : null)
        .then(userData => {
          if (userData) {
            const enriched = {
              ...userData,
              companyUuid: userData.companyUuid || 'e6365603-dd97-49d5-afbe-7df91db57573',
              companyName: userData.companyName || 'Maxxna Energy Services'
            };
            setUser(enriched);
            localStorage.setItem('safetydocs_user', JSON.stringify(enriched));
          } else {
            logout();
          }
        })
        .catch(() => { })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }

    const enriched = {
      ...data.user,
      companyUuid: data.user.companyUuid || 'e6365603-dd97-49d5-afbe-7df91db57573',
      companyName: data.user.companyName || 'Maxxna Energy Services'
    };

    setToken(data.token);
    setUser(enriched);
    localStorage.setItem('safetydocs_token', data.token);
    localStorage.setItem('safetydocs_user', JSON.stringify(enriched));
    return enriched;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('safetydocs_token');
    localStorage.removeItem('safetydocs_user');
  };

  const isAdmin = user?.role === 'admin';
  const canViewAudits = user?.role === 'admin' || user?.role === 'safety';

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAdmin, canViewAudits, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
