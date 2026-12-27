import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FiBarChart2, FiBox, FiCpu, FiGrid, FiLogOut, FiMenu, FiMoon, FiPackage,
  FiSettings, FiShield, FiStar, FiSun, FiTag, FiUsers, FiX,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const LINKS = [
  ['Overview', '/admin', FiBarChart2], ['Products', '/admin/products', FiBox],
  ['Categories', '/admin/categories', FiGrid], ['Brands', '/admin/brands', FiTag],
  ['Orders', '/admin/orders', FiPackage], ['Customers', '/admin/customers', FiUsers],
  ['Reviews', '/admin/reviews', FiStar], ['Marketing', '/admin/marketing', FiTag],
  ['AI Recommendations', '/admin/recommendations', FiCpu], ['Settings', '/admin/settings', FiSettings],
  ['Admin Profile', '/admin/profile', FiShield],
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const handleLogout = async () => { await logout(); toast('Signed out'); navigate('/admin/login'); };
  return (
    <div className="min-h-screen bg-ink-50 dark:bg-navy-950">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-navy-800 bg-navy-900 px-4 text-white lg:px-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(!open)} className="rounded-lg p-2 hover:bg-white/10 lg:hidden" aria-label="Menu">{open ? <FiX size={20} /> : <FiMenu size={20} />}</button>
          <Link to="/admin" className="flex items-center gap-2 font-display text-lg font-extrabold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500">A</span> Aurora <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-accent-300">Admin</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 sm:inline">DEMO DATA · SANDBOX</span>
          <button onClick={toggle} className="rounded-lg p-2 hover:bg-white/10" aria-label="Theme">{theme === 'dark' ? <FiSun size={18} /> : <FiMoon size={18} />}</button>
          <Link to="/" className="hidden text-xs font-semibold text-ink-300 hover:text-white sm:inline">View storefront ↗</Link>
          <span className="hidden text-xs font-semibold md:inline">{user?.name}</span>
          <button onClick={handleLogout} className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"><FiLogOut size={14} /> Sign out</button>
        </div>
      </header>
      <div className="flex">
        <aside className={`fixed bottom-0 left-0 top-16 z-30 w-60 overflow-y-auto border-r border-ink-200 bg-white p-3 transition-transform dark:border-navy-800 dark:bg-navy-900 lg:sticky lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
          <nav className="space-y-0.5">
            {LINKS.map(([label, to, Icon]) => (
              <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-navy-800 text-white dark:bg-accent-500' : 'text-ink-600 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-navy-800'}`}>
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-4 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
