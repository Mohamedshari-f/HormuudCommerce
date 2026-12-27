import { createContext, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FiAlertCircle, FiCheckCircle, FiInfo, FiX } from 'react-icons/fi';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = (id) => setToasts((list) => list.filter((t) => t.id !== id));
  const toast = (message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => dismiss(id), 4200);
  };
  const styles = {
    success: { icon: <FiCheckCircle className="text-emerald-500" />, bar: 'bg-emerald-500' },
    error: { icon: <FiAlertCircle className="text-rose-500" />, bar: 'bg-rose-500' },
    info: { icon: <FiInfo className="text-navy-500 dark:text-accent-400" />, bar: 'bg-navy-500' },
  };
  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto relative overflow-hidden rounded-xl border border-ink-200 bg-white p-3.5 shadow-lift dark:border-navy-700 dark:bg-navy-900">
              <div className={`absolute inset-y-0 left-0 w-1 ${styles[t.type].bar}`} />
              <div className="flex items-start gap-3 pl-2">
                <span className="mt-0.5 text-lg">{styles[t.type].icon}</span>
                <p className="flex-1 text-sm font-medium text-ink-800 dark:text-ink-100">{t.message}</p>
                <button onClick={() => dismiss(t.id)} className="text-ink-400 hover:text-ink-700 dark:hover:text-white" aria-label="Dismiss notification"><FiX /></button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
