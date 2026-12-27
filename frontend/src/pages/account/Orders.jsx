import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch, FiTruck } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { EmptyState, Pagination, StatusBadge } from '../../components/UI.jsx';
import { currency, formatDate } from '../../utils/format.js';

export default function Orders() {
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [number, setNumber] = useState('');
  const [tracking, setTracking] = useState(null);

  useEffect(() => {
    const query = { page, limit: 10 };
    if (status) query.status = status;
    endpoints.orders.mine(query).then(setData).catch(() => {});
  }, [status, page]);

  const track = async (e) => {
    e.preventDefault();
    try { setTracking(await endpoints.orders.track(number.trim())); }
    catch { setTracking(null); }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="font-display text-2xl font-bold">Orders & tracking</h1><p className="mt-1 text-sm text-ink-500">Review your order history and track deliveries.</p></div>
      <div className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold"><FiTruck size={16} className="text-accent-500" /> Track an order</h2>
        <form onSubmit={track} className="mt-3 flex flex-wrap gap-2">
          <div className="relative flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={15} /><input className="input pl-9" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="AUR-… order number" required /></div>
          <button className="btn-primary">Track</button>
        </form>
        {tracking && (
          <div className="mt-4 rounded-xl bg-ink-50 p-4 text-sm dark:bg-navy-950">
            <div className="flex flex-wrap items-center gap-2"><strong>{tracking.orderNumber}</strong><StatusBadge status={tracking.status} /><StatusBadge status={tracking.paymentStatus} /><span className="text-xs text-ink-500">Est. {tracking.estimatedDeliveryDays} days</span></div>
            <div className="mt-3 space-y-2">{tracking.timeline?.map((t, i) => <div key={i} className="flex gap-3 text-xs"><span className="font-semibold capitalize">{String(t.status).replace(/_/g, ' ')}</span><span className="text-ink-500">{formatDate(t.at || t.date)}</span></div>)}</div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {['', 'pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].map((s) => (
          <button key={s || 'all'} onClick={() => { setStatus(s); setPage(1); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${status === s ? 'bg-navy-800 text-white dark:bg-accent-500' : 'border border-ink-300 dark:border-navy-700'}`}>{s || 'All orders'}</button>
        ))}
      </div>
      {data.items.length ? <div className="space-y-4">{data.items.map((o) => (
        <div key={o._id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 pb-3 dark:border-navy-800">
            <div><Link to={`/order-confirmation/${o._id}`} className="font-display text-base font-bold hover:text-accent-600">{o.orderNumber}</Link><p className="text-xs text-ink-500">{formatDate(o.createdAt)} · {o.items?.length || 0} items</p></div>
            <div className="flex items-center gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} /></div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">{o.items?.slice(0, 4).map((item, i) => <img key={i} src={item.image} alt="" className="h-12 w-12 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />)}</div>
            <div className="flex items-center gap-4"><span className="font-display text-lg font-extrabold">{currency(o.total)}</span><Link to={`/order-confirmation/${o._id}`} className="btn-outline py-1.5 text-xs">Details</Link></div>
          </div>
        </div>
      ))}</div> : <EmptyState icon="📦" title="No orders found" description="Orders you place will appear here with live status tracking." action={{ label: 'Start shopping', to: '/shop' }} />}
      <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </div>
  );
}
