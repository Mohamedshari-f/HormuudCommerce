import { useEffect, useState } from 'react';
import { FiEye } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, Pagination, StatusBadge } from '../../components/UI.jsx';
import { currency, formatDateTime } from '../../utils/format.js';

export default function Orders() {
  const { toast } = useToast();
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const load = () => endpoints.orders.adminList({ status, q, page, limit: 15 }).then(setData).catch(() => {});
  useEffect(() => { load(); }, [status, q, page]);

  const changeStatus = async (id, next) => {
    try { await endpoints.orders.updateStatus(id, { status: next }); toast(`Order marked ${next}`); load(); setDetail(null); }
    catch (err) { toast(err.message, 'error'); }
  };
  const refund = async (order) => {
    if (!window.confirm(`Refund ${order.orderNumber}? Sandbox orders have no real charge.`)) return;
    try { await endpoints.orders.refund(order._id, 'Administrator demonstration refund'); toast('Order refunded'); load(); setDetail(null); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div><h1 className="font-display text-2xl font-extrabold">Orders</h1><p className="mt-1 text-sm text-ink-500">{data.pagination.total} orders · sandbox/demo fulfillment workflow</p></div>
      <div className="flex flex-wrap gap-3"><input className="input max-w-xs" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Order number or recipient…" /><select className="input max-w-[180px]" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-ink-100 text-xs uppercase text-ink-500 dark:border-navy-800"><tr><th className="p-4">Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Payment</th><th className="p-4 text-right">Actions</th></tr></thead>
        <tbody className="divide-y divide-ink-100 dark:divide-navy-800">{data.items.map((o) => (
          <tr key={o._id}>
            <td className="p-4 font-bold">{o.orderNumber}</td>
            <td className="text-xs">{o.user?.name || '—'}<br /><span className="text-ink-500">{o.user?.email}</span></td>
            <td className="text-xs text-ink-500">{formatDateTime(o.createdAt)}</td>
            <td className="font-bold">{currency(o.total)}</td>
            <td><StatusBadge status={o.status} /></td>
            <td><StatusBadge status={o.paymentStatus} /></td>
            <td className="p-4 text-right"><button onClick={async () => { const d = await endpoints.orders.adminGet(o._id); setDetail({ ...d.order, payments: d.payments }); }} className="btn-outline py-1 text-xs"><FiEye size={13} /> Details</button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.orderNumber || 'Order'} wide>
        {detail && <div className="space-y-5 text-sm">
          <div className="flex flex-wrap gap-2"><StatusBadge status={detail.status} /><StatusBadge status={detail.paymentStatus} /><span className="text-ink-500">{formatDateTime(detail.createdAt)}</span></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-ink-100 p-4 dark:border-navy-800"><h4 className="font-bold">Shipping</h4><p className="mt-2 text-ink-600 dark:text-ink-300">{detail.shippingAddress?.fullName}<br />{detail.shippingAddress?.line1}<br />{detail.shippingAddress?.city}, {detail.shippingAddress?.state} {detail.shippingAddress?.postalCode}<br />{detail.shippingAddress?.country}</p><p className="mt-2 text-xs text-ink-500">{detail.shippingMethod} · {detail.paymentMethod}</p></div>
            <div className="rounded-xl border border-ink-100 p-4 dark:border-navy-800"><h4 className="font-bold">Timeline</h4><div className="mt-2 space-y-1.5">{detail.timeline?.map((t, i) => <p key={i} className="text-xs"><span className="font-semibold capitalize">{String(t.status).replace(/_/g, ' ')}</span> · {formatDateTime(t.at || t.date)}{t.note ? ` — ${t.note}` : ''}</p>)}</div></div>
          </div>
          <div><h4 className="font-bold">Items</h4><div className="mt-2 divide-y divide-ink-100 dark:divide-navy-800">{detail.items?.map((it, i) => <div key={i} className="flex justify-between py-2"><span>{it.name} × {it.quantity}</span><span className="font-semibold">{currency(it.lineTotal)}</span></div>)}<div className="flex justify-between pt-2 text-base font-extrabold"><span>Total</span><span>{currency(detail.total)}</span></div></div></div>
          <div className="flex flex-wrap gap-2">{['processing', 'shipped', 'delivered', 'cancelled'].map((s) => <button key={s} disabled={detail.status === s} onClick={() => changeStatus(detail._id, s)} className="btn-outline py-1.5 text-xs capitalize">Mark {s}</button>)}{detail.status !== 'refunded' && <button onClick={() => refund(detail)} className="btn-ghost py-1.5 text-xs text-rose-600">Refund order</button>}</div>
        </div>}
      </Modal>
    </div>
  );
}
