import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { endpoints } from '../../services/endpoints.js';
import { EmptyState } from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function RecommendationHistory() {
  const [items, setItems] = useState([]);
  useEffect(() => { endpoints.recommendations.history().then(setItems).catch(() => {}); }, []);
  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-bold">Recommendation history</h1>
      <p className="mb-6 text-sm text-ink-500">Algorithm, strategy, scores and cold-start status recorded for every generated batch.</p>
      {items.length ? <div className="space-y-4">{items.map((r) => (
        <div key={r._id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><span className="badge bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">{r.strategy}</span><span className="badge bg-ink-100 text-ink-600 dark:bg-navy-800 dark:text-ink-300">{r.algorithm || r.model || 'hybrid'}</span>{r.coldStart && <span className="badge bg-amber-100 text-amber-800">Cold start</span>}</div><span className="text-xs text-ink-400">{formatDateTime(r.generatedAt)}</span></div>
          <div className="mt-3 flex flex-wrap gap-3">{(r.items || []).map((entry, i) => (
            <Link key={i} to={`/product/${entry.product?.slug || entry.product}`} className="flex items-center gap-2 rounded-xl border border-ink-100 px-2.5 py-1.5 text-xs hover:border-accent-400 dark:border-navy-800">
              {entry.product?.images?.[0] && <img src={entry.product.images[0]} alt="" className="h-8 w-8 rounded-lg object-cover" />}
              <span><span className="font-semibold">{entry.product?.name || 'Product'}</span>{entry.score !== undefined && <span className="ml-2 text-accent-600">{(Number(entry.score) * 100).toFixed(0)}%</span>}</span>
            </Link>
          ))}</div>
        </div>
      ))}</div> : <EmptyState icon="🧠" title="No recommendation batches yet" description="Browse AI picks and your personalization history will be recorded here." action={{ label: 'Get AI picks', to: '/shop?ai=true' }} />}
    </div>
  );
}
