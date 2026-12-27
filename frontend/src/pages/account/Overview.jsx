import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiCpu, FiHeart, FiPackage, FiStar, FiTruck } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { endpoints } from '../../services/endpoints.js';
import { StatusBadge } from '../../components/UI.jsx';
import { currency, formatDate } from '../../utils/format.js';

export default function Overview() {
  const { user, addresses } = useAuth();
  const { products: wishlist } = useWishlist();
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState(null);
  const [recs, setRecs] = useState(null);

  useEffect(() => {
    endpoints.orders.mine({ limit: 5 }).then((d) => setOrders(d.items || [])).catch(() => {});
    endpoints.reviews.mine().then(setReviews).catch(() => {});
    endpoints.notifications.list().then(setNotifications).catch(() => {});
    endpoints.recommendations.personalized({ limit: 4, context: 'account-dashboard' }).then(setRecs).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="card bg-gradient-to-r from-navy-900 to-navy-800 p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-accent-300">MY DASHBOARD</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold">Welcome back, {user?.name?.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-ink-300">{user?.email}{user?.isDemo && <span className="badge ml-2 bg-accent-500/20 text-accent-300">Demo account</span>}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Orders', orders.length, '/account/orders', FiPackage],
          ['Wishlist', wishlist.length, '/account/wishlist', FiHeart],
          ['Reviews', reviews.length, '/account/reviews', FiStar],
          ['Addresses', addresses.length, '/account/addresses', FiTruck],
        ].map(([label, value, to, Icon]) => (
          <Link key={label} to={to} className="card flex items-center justify-between p-5 transition hover:border-accent-500">
            <div><p className="text-xs font-bold uppercase tracking-wide text-ink-500">{label}</p><p className="mt-1 font-display text-3xl font-extrabold text-navy-900 dark:text-white">{value}</p></div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-accent-400"><Icon size={20} /></span>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-base font-bold">Recent orders</h2><Link to="/account/orders" className="text-xs font-semibold text-accent-600">View all →</Link></div>
          <div className="space-y-3">
            {orders.map((o) => (
              <Link key={o._id} to={`/order-confirmation/${o._id}`} className="flex items-center justify-between rounded-xl border border-ink-100 p-3 hover:border-accent-400 dark:border-navy-800">
                <div><p className="text-sm font-bold">{o.orderNumber}</p><p className="text-xs text-ink-500">{formatDate(o.createdAt)} · {o.items?.length || 0} items</p></div>
                <div className="text-right"><StatusBadge status={o.status} /><p className="mt-1 text-sm font-bold">{currency(o.total)}</p></div>
              </Link>
            ))}
            {!orders.length && <p className="text-sm text-ink-500">No orders yet.</p>}
          </div>
        </div>
        <div className="space-y-6">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-display text-base font-bold"><FiBell size={17} /> Latest notifications</h2><Link to="/account/notifications" className="text-xs font-semibold text-accent-600">View all →</Link></div>
            {(notifications?.items || []).slice(0, 3).map((n) => <div key={n._id} className="border-b border-ink-100 py-2 last:border-0 dark:border-navy-800"><p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-ink-500">{n.message}</p></div>)}
            {!notifications?.items?.length && <p className="text-sm text-ink-500">You're all caught up.</p>}
          </div>
          <div className="card border-accent-200 p-5 dark:border-accent-900/50">
            <h2 className="flex items-center gap-2 font-display text-base font-bold"><FiCpu size={17} className="text-accent-500" /> Your AI picks</h2>
            <p className="mt-1 text-xs text-ink-500">{recs?.explanation || 'Recommendations update as you browse and shop.'}</p>
            {recs?.strategy && <span className="badge mt-2 bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">{recs.strategy}</span>}
            <Link to="/shop?ai=true" className="btn-primary mt-4 w-full">See personalized picks</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
