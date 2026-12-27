import { useEffect, useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Pagination } from '../../components/UI.jsx';
import { formatDate } from '../../utils/format.js';

export default function Reviews() {
  const { toast } = useToast();
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const load = () => endpoints.reviews.adminList({ status, page, limit: 15 }).then(setData).catch(() => {});
  useEffect(() => { load(); }, [status, page]);
  const moderate = async (id, next) => {
    try { await endpoints.reviews.moderate(id, { status: next }); toast(`Review ${next}`); load(); }
    catch (err) { toast(err.message, 'error'); }
  };
  return (
    <div className="space-y-5">
      <div><h1 className="font-display text-2xl font-extrabold">Review moderation</h1><p className="mt-1 text-sm text-ink-500">{data.pagination.total} reviews · approved reviews update product rating averages</p></div>
      <select className="input max-w-[180px]" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['pending', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}</select>
      <div className="space-y-3">{data.items.map((r) => (
        <div key={r._id} className="card flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="max-w-2xl"><div className="flex items-center gap-2"><span className="font-bold text-amber-500">{'★'.repeat(r.rating)}</span><span className={`badge capitalize ${r.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : r.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{r.status}</span><span className="text-xs text-ink-400">{formatDate(r.createdAt)}</span></div>
            <p className="mt-2 font-display text-sm font-bold">{r.title}</p><p className="mt-1 text-sm text-ink-600 dark:text-ink-300">{r.comment}</p>
            <p className="mt-2 text-xs text-ink-500">{r.user?.name} on {r.product?.name}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">{r.status !== 'approved' && <button onClick={() => moderate(r._id, 'approved')} className="btn-primary py-1.5 text-xs">Approve</button>}{r.status !== 'rejected' && <button onClick={() => moderate(r._id, 'rejected')} className="btn-outline py-1.5 text-xs">Reject</button>}<button onClick={async () => { if (!window.confirm('Delete this review?')) return; try { await endpoints.reviews.remove(r._id); toast('Review deleted'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost py-1.5 text-xs text-rose-600">Delete</button></div>
        </div>
      ))}</div>
      <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </div>
  );
}
