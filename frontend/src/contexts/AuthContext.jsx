import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';
import { setFileToken } from '../services/fileLinks';

// The server's file token lasts 60 minutes; refresh well before that.
const FILE_TOKEN_REFRESH_MS = 25 * 60 * 1000;

async function refreshFileToken() {
  try { setFileToken((await authAPI.fileToken()).data.file_token); } catch { /* files stay closed until the next try */ }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [brand, setBrandState] = useState(() => localStorage.getItem('bdvv_brand') || 'bdvv');

  // Apply brand to DOM
  const applyBrand = useCallback((b) => {
    document.documentElement.setAttribute('data-brand', b);
    localStorage.setItem('bdvv_brand', b);
    setBrandState(b);
  }, []);

  // Initialize: verify session via /auth/me (bearer token attached automatically
  // by the request interceptor in services/api.js, if one is stored)
  // User profile (non-sensitive) is cached in localStorage for instant hydration
  useEffect(() => {
    const savedUser = localStorage.getItem('bdvv_user');
    if (savedUser) {
      try { setUser(JSON.parse(savedUser)); } catch (e) { localStorage.removeItem('bdvv_user'); }
    }
    // Always verify the session is still valid
    authAPI.me()
      .then(async res => {
        // Fetch before the first screen draws, so images have a working link.
        if (!res.data.must_change_pin) await refreshFileToken();
        setUser(res.data);
        localStorage.setItem('bdvv_user', JSON.stringify(res.data));
      })
      .catch(() => {
        // Token expired or missing — clear cached session
        setUser(null);
        localStorage.removeItem('bdvv_user');
        localStorage.removeItem('bdvv_token');
      })
      .finally(() => setLoading(false));

    // Apply saved brand
    const savedBrand = localStorage.getItem('bdvv_brand') || 'bdvv';
    document.documentElement.setAttribute('data-brand', savedBrand);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the file token fresh, including after the computer wakes from sleep.
  const canOpenFiles = !!user && !user.must_change_pin;
  useEffect(() => {
    if (!canOpenFiles) return undefined;
    const timer = setInterval(refreshFileToken, FILE_TOKEN_REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') refreshFileToken(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [canOpenFiles]);

  const startSession = useCallback((data) => {
    const { user: userData, token, file_token: newFileToken } = data;
    setFileToken(newFileToken);
    // The server also sets an httpOnly cookie, but the frontend/backend are on
    // different domains (Vercel/Railway), so that cookie is third-party and gets
    // blocked by Safari and Chrome/Firefox private browsing. The bearer token is
    // the reliable cross-domain session mechanism (see services/api.js).
    localStorage.setItem('bdvv_user', JSON.stringify(userData));
    localStorage.setItem('bdvv_token', token);
    setUser(userData);
    return userData;
  }, []);

  const login = useCallback(async (staffId, pin) => (
    startSession((await authAPI.login(staffId, pin)).data)
  ), [startSession]);

  const changePin = useCallback(async (currentPin, newPin) => (
    startSession((await authAPI.changePin(currentPin, newPin)).data)
  ), [startSession]);

  const logout = useCallback(async () => {
    try { await authAPI.logout(); } catch (_) { /* ignore — clear client side anyway */ }
    localStorage.removeItem('bdvv_user');
    localStorage.removeItem('bdvv_token');
    setFileToken(null);
    setUser(null);
  }, []);

  const switchBrand = useCallback((newBrand) => {
    applyBrand(newBrand);
  }, [applyBrand]);

  return (
    <AuthContext.Provider value={{ user, loading, brand, login, changePin, logout, switchBrand }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
