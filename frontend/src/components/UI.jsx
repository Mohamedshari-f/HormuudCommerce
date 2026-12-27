import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function SectionHeader({ title, subtitle, action, badge }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {badge && <span className="badge mb-2 bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">{badge}</span>}
        <h2 className="font-display text-2xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-500 dark:text-ink-400">{subtitle}</p>}
      </div>
      {action && <Link to={action.to} className="inline-flex items-center gap-1 text-sm font-semibold text-navy-700 hover:text-accent-600 dark:text-accent-400">{action.label} →</Link>}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-50 text-3xl text-navy-600 dark:bg-navy-800 dark:text-accent-400">{icon || '✨'}</div>
      <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-ink-500 dark:text-ink-400">{description}</p>
      {action && <Link to={action.to} className="btn-primary mt-5">{action.label}</Link>}
    </motion.div>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 2);
  return (
    <div className="mt-8 flex items-center justify-center gap-1.5">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="btn-outline px-3 py-2 text-xs">Prev</button>
      {pages.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - pages[i - 1] > 1 && <span className="px-1 text-ink-400">…</span>}
          <button onClick={() => onChange(n)} className={`h-9 w-9 rounded-lg text-sm font-semibold transition ${n === page ? 'bg-navy-800 text-white dark:bg-accent-500' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-navy-800'}`}>{n}</button>
        </span>
      ))}
      <button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="btn-outline px-3 py-2 text-xs">Next</button>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()}
        className={`card max-h-[90vh] w-full overflow-y-auto p-6 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="btn-ghost px-2 py-1 text-lg" aria-label="Close">✕</button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const colors = {
    delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    shipped: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    processing: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    pending: 'bg-ink-100 text-ink-700 dark:bg-navy-800 dark:text-ink-300',
    cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    refunded: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    sandbox_authorized: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  };
  return <span className={`badge capitalize ${colors[status] || colors.pending}`}>{String(status || '').replace(/_/g, ' ')}</span>;
}

export { SectionHeader };
