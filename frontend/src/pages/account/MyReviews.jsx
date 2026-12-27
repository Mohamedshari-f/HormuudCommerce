import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiStar, FiTrash2 } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { EmptyState } from '../../components/UI.jsx';
import { formatDate } from '../../utils/format.js';

export default function MyReviews() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState([]);
  const load = () => endpoints.reviews.mine().then(setReviews).catch(() => {});
  useEffect(() => { load(); }, []);
  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-bold">My reviews</h1>
      <p className="mb-6 text-sm text-ink-500">Your ratings directly contribute to the recommendation and rating-prediction models.</p>
      {reviews.length ? <div className="space-y-4">{reviews.map((r) => (
        <div key={r._id} className="card flex items-start justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-1 text-amber-500">{Array.from({ length: r.rating }).map((_, i) => <FiStar key={i} size={14} fill="currentColor" />)}<span className="badge ml-2 bg-ink-100 text-ink-600 capitalize dark:bg-navy-800 dark:text-ink-300">{r.status}</span></div>
            <Link to={`/product/${r.product?.slug}`} className="mt-2 block font-display text-sm font-bold hover:text-accent-600">{r.product?.name || 'Product'} →</Link>
            <p className="mt-1 text-sm font-semibold">{r.title}</p>
            <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">{r.comment}</p>
            <p className="mt-2 text-xs text-ink-400">{formatDate(r.createdAt)}</p>
          </div>
          <button onClick={async () => { try { await endpoints.reviews.removeMine(r._id); toast('Review deleted'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost p-2 text-rose-500" aria-label="Delete"><FiTrash2 size={16} /></button>
        </div>
      ))}</div> : <EmptyState icon="⭐" title="No reviews yet" description="Write a review on any product page to contribute to the dataset." action={{ label: 'Browse products', to: '/shop' }} />}
    </div>
  );
}
