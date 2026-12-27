import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FiBell, FiCreditCard, FiHeart, FiHome, FiInfo, FiLogOut, FiMapPin,
  FiPackage, FiSettings, FiShield, FiSliders, FiStar, FiTruck, FiUser,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const LINKS = [
  ['Overview', '/account', FiHome], ['Profile', '/account/profile', FiUser],
  ['Security', '/account/security', FiShield], ['Addresses', '/account/addresses', FiMapPin],
  ['Orders', '/account/orders', FiPackage], ['Wishlist', '/account/wishlist', FiHeart],
  ['Recently Viewed', '/account/recently-viewed', FiTruck], ['My Reviews', '/account/reviews', FiStar],
  ['Notifications', '/account/notifications', FiBell], ['Recommendation History', '/account/recommendations', FiSliders],
  ['Settings', '/account/settings', FiSettings],
];

export default function AccountLayout() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const handleLogout = async () => { await logout(); toast('Signed out'); navigate('/'); };
  return (
    <div className="container-app grid gap-6 py-8 lg:grid-cols-[240px_1fr]">
      <aside className="card h-fit p-3">
        <div className="mb-3 border-b border-ink-100 px-3 py-2 dark:border-navy-800">
          <p className="font-display text-sm font-bold text-navy-900 dark:text-white">My Account</p>
          <p className="truncate text-xs text-ink-500">{user?.name}</p>
        </div>
        <nav className="space-y-0.5">
          {LINKS.map(([label, to, Icon]) => (
            <NavLink key={to} to={to} end={to === '/account'} className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-navy-800 text-white dark:bg-accent-500' : 'text-ink-600 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-navy-800'}`}>
              <Icon size={16} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-3 border-t border-ink-100 pt-3 dark:border-navy-800">
          {user?.role === 'admin' && <Link to="/admin" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-accent-600 hover:bg-accent-50 dark:hover:bg-navy-800"><FiShield size={16} /> Admin console</Link>}
          <button onClick={handleLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"><FiLogOut size={16} /> Sign out</button>
        </div>
      </aside>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
