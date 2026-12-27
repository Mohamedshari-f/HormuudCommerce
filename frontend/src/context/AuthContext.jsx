import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { endpoints } from '../services/endpoints.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = localStorage.getItem('aurora_token');
    if (!token) { setUser(null); setAddresses([]); setLoading(false); return; }
    try {
      const data = await endpoints.auth.me();
      setUser(data.user);
      setAddresses(data.addresses || []);
    } catch {
      localStorage.removeItem('aurora_token');
      setUser(null);
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = async (credentials, admin = false) => {
    const data = admin ? await endpoints.auth.adminLogin(credentials) : await endpoints.auth.login(credentials);
    localStorage.setItem('aurora_token', data.token);
    await refresh();
    return data.user;
  };

  const register = async (payload) => {
    const data = await endpoints.auth.register(payload);
    localStorage.setItem('aurora_token', data.token);
    await refresh();
    return data.user;
  };

  const logout = async () => {
    await endpoints.auth.logout().catch(() => {});
    localStorage.removeItem('aurora_token');
    setUser(null);
    setAddresses([]);
  };

  const saveAddress = async (payload, id) => {
    const data = id ? await endpoints.auth.updateAddress(id, payload) : await endpoints.auth.createAddress(payload);
    setAddresses(data.addresses || []);
    return data.address;
  };

  const removeAddress = async (id) => {
    const data = await endpoints.auth.deleteAddress(id);
    setAddresses(data.addresses || []);
  };

  return (
    <AuthContext.Provider value={{ user, addresses, loading, refresh, login, register, logout, saveAddress, removeAddress, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
