import { useEffect, useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, Pagination } from '../../components/UI.jsx';
import { currency, formatDate } from '../../utils/format.js';

export default function Customers() {
  const { toast } = useToast();
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const load = () => endpoints.admin.customers({ q, page, limit: 15 }).then(setData).catch(() => {});
  useEffect(() => { load(); }, [q, page]);
  return (
    <div className="space-y-5">
      <div><h1 className="font-display text-2xl font-extrabold">Customers</h1><p className="mt-1 text-sm text-ink-500">{data.pagination.total} registered customers with computed order totals</p></div>
      <input className="input max-w-sm" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name or email…" />
      <div className="card overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-ink-100 text-xs uppercase text-ink-500 dark:border-navy-800"><tr><th className="p-4">Customer</th><th>Joined</th><th>Orders</th><th>Total spent</th><th>Status</th><th className="p-4 text-right">Actions</th></tr></thead>
        <tbody className="divide-y divide-ink-100 dark:divide-navy-800">{data.items.map((u) => (
          <tr key={u._id}>
            <td className="p-4"><p className="font-bold">{u.name}</p><p className="text-xs text-ink-500">{u.email}</p></td>
            <td className="text-xs text-ink-500">{formatDate(u.createdAt)}</td>
            <td>{u.orders}</td>
            <td className="font-bold">{currency(u.totalSpent)}</td>
            <td><span className={`badge ${u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{u.isActive ? 'Active' : 'Inactive'}</span></td>
            <td className="p-4 text-right"><button onClick={() => endpoints.admin.customer(u._id).then(setDetail)} className="btn-outline py-1 text-xs mr-2">Profile</button><button onClick={async () => { try { await endpoints.admin.setCustomerStatus(u._id, !u.isActive); toast('Customer status updated'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost py-1 text-xs">{u.isActive ? 'Deactivate' : 'Activate'}</button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.user?.name || 'Customer'} wide>
        {detail && <div className="space-y-4 text-sm">
          <p className="text-ink-500">{detail.user.email} · {detail.interactionCount} recorded interactions · joined {formatDate(detail.user.createdAt)}</p>
          <h4 className="font-bold">Recent orders ({detail.orders.length})</h4>
          {detail.orders.map((o) => <div key={o._id} className="flex justify-between border-b border-ink-100 py-2 dark:border-navy-800"><span>{o.orderNumber} · {formatDate(o.createdAt)}</span><span className="font-semibold">{currency(o.total)}</span></div>)}
          <h4 className="font-bold">Reviews ({detail.reviews.length})</h4>
          {detail.reviews.map((r) => <p key={r._id} className="text-xs text-ink-600 dark:text-ink-300">{r.rating}★ {r.title} · {r.product?.name}</p>)}
        </div>}
      </Modal>
    </div>
  );
}
