import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { deriveKey } from '../utils/crypto';
import { authApi } from '../api/client';

const AuthContext = createContext(null);

/**
 * AuthProvider holds:
 *   - user          – { id, email, createdAt } or null
 *   - cryptoKey     – in-memory CryptoKey derived from password (never stored)
 *   - token         – JWT string held in memory via window.__securevault_token
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cryptoKey, setCryptoKey] = useState(null);
  const [loading, setLoading] = useState(false);

  // Listen for global 401 events (expired/invalid token)
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setCryptoKey(null);
      window.__securevault_token = null;
    };
    window.addEventListener('sv:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sv:unauthorized', handleUnauthorized);
  }, []);

  const register = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const data = await authApi.register(email, password);
      window.__securevault_token = data.token;
      const key = await deriveKey(password, email);
      setUser(data.user);
      setCryptoKey(key);
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error || 'Registration failed';
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const data = await authApi.login(email, password);
      window.__securevault_token = data.token;
      const key = await deriveKey(password, email);
      setUser(data.user);
      setCryptoKey(key);
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error || 'Login failed';
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    window.__securevault_token = null;
    setUser(null);
    setCryptoKey(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, cryptoKey, loading, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
