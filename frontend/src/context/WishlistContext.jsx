import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { endpoints } from '../services/endpoints.js';
import { useAuth } from './AuthContext.jsx';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);

  const refresh = useCallback(async () => {
    if (!user) { setProducts([]); return; }
    try { const data = await endpoints.wishlist.get(); setProducts(data.products || []); }
    catch { setProducts([]); }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const ids = new Set(products.map((p) => p._id));
  const toggle = async (productId) => {
    if (!user) return { requiresAuth: true };
    const data = await endpoints.wishlist.toggle(productId);
    await refresh();
    return data;
  };

  return (
    <WishlistContext.Provider value={{ products, ids, has: (id) => ids.has(id), toggle, refresh }}>
      {children}
    </WishlistContext.Provider>
  );
}

export const useWishlist = () => useContext(WishlistContext);
