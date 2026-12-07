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
  const [enabledModules, setEnabledModules] = useState(() => {
    try {
      const cached = localStorage.getItem('safetydocs_enabled_modules');
      if (!cached || cached === 'null') return null;
      const parsed = JSON.parse(cached);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  });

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

      // Fetch company enabled menu modules
      fetch('/api/company/modules', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data && 'enabledModules' in data) {
            setEnabledModules(data.enabledModules);
            localStorage.setItem('safetydocs_enabled_modules', JSON.stringify(data.enabledModules));
          }
        })
        .catch(() => { });
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (email, password, mfaCode = '') => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, ...(mfaCode ? { mfaCode } : {}) })
    });

    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || 'Login failed');
      err.code = data.code || null;
      err.mfaRequired = Boolean(data.mfaRequired);
      throw err;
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

  const registerProfile = async (payload) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to create profile');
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

  const updateProfile = async (payload) => {
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save profile');
    }
    const updated = { ...user, ...data.profile, profileCompleted: true };
    setUser(updated);
    localStorage.setItem('safetydocs_user', JSON.stringify(updated));
    return updated;
  };

  const saveEnabledModules = async (modulesList) => {
    const res = await fetch('/api/company/modules', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ enabledModules: modulesList })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update menu modules');
    }
    setEnabledModules(data.enabledModules);
    localStorage.setItem('safetydocs_enabled_modules', JSON.stringify(data.enabledModules));
    return data.enabledModules;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setEnabledModules(null);
    localStorage.removeItem('safetydocs_token');
    localStorage.removeItem('safetydocs_user');
    localStorage.removeItem('safetydocs_enabled_modules');
  };

  const isAdmin = user?.role === 'admin';
  const canViewAudits = ['admin', 'safety', 'division_manager', 'client_auditor'].includes(user?.role);

  return (
    <AuthContext.Provider value={{ user, token, login, registerProfile, updateProfile, logout, isAdmin, canViewAudits, loading, enabledModules, saveEnabledModules }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
