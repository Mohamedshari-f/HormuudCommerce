import { createContext, useContext, useState } from 'react';

const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const [items, setItems] = useState([]);
  const toggle = (product) => {
    setItems((list) => {
      if (list.some((p) => p._id === product._id)) return list.filter((p) => p._id !== product._id);
      if (list.length >= 4) return [...list.slice(1), product];
      return [...list, product];
    });
  };
  const remove = (id) => setItems((list) => list.filter((p) => p._id !== id));
  const clear = () => setItems([]);
  const has = (id) => items.some((p) => p._id === id);
  return <CompareContext.Provider value={{ items, toggle, remove, clear, has }}>{children}</CompareContext.Provider>;
}

export const useCompare = () => useContext(CompareContext);
