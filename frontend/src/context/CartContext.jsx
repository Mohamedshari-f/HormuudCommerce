import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { endpoints } from '../services/endpoints.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try { setCart(await endpoints.cart.get()); }
    catch { setCart(null); }
  }, []);

  useEffect(() => { refresh(); }, [refresh, user?._id]);

  const run = async (fn) => {
    setBusy(true);
    try { const data = await fn(); setCart(data); return data; }
    finally { setBusy(false); }
  };

  const value = {
    cart,
    busy,
    count: cart?.items?.reduce((s, i) => s + i.quantity, 0) || 0,
    refresh,
    addItem: (d) => run(() => endpoints.cart.add(d)),
    updateItem: (id, quantity) => run(() => endpoints.cart.update(id, quantity)),
    removeItem: (id) => run(() => endpoints.cart.remove(id)),
    clear: () => run(() => endpoints.cart.clear()),
    applyCoupon: (code) => run(() => endpoints.cart.applyCoupon(code)),
    removeCoupon: () => run(() => endpoints.cart.removeCoupon()),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
