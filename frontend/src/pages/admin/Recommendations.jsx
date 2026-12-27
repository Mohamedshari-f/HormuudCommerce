import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiCpu, FiEye, FiLayers, FiMousePointer, FiRefreshCw, FiShoppingBag, FiSliders, FiTrendingUp, FiZap } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

const METRICS = ['precision@k', 'recall@k', 'f1@k', 'map@k', 'ndcg@k', 'coverage', 'diversity'];

const CAPABILITIES = [
  { icon: FiLayers, title: 'Content-Based Filtering', desc: 'TF-IDF (1–2 grams) product vectors with cosine similarity and weighted user centroids.' },
  { icon: FiCpu, title: 'Collaborative Filtering', desc: 'User-kNN, Item-kNN, and TruncatedSVD latent factors on implicit confidence matrices.' },
  { icon: FiSliders, title: 'Hybrid Score Fusion', desc: 'Sparsity-adaptive linear fusion balancing content relevance and collaborative signals.' },
  { icon: FiZap, title: 'Cold-Start Fallback', desc: 'Popularity, 30-day trend, rating quality, and category diversity for new users.' },
];

export default function Recommendations() {
  const { toast } = useToast();
  const [evaluation, setEvaluation] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [training, setTraining] = useState(false);
  const [weight, setWeight] = useState(0.4);

  const load = () => Promise.all([
    endpoints.recommendations.evaluation().catch(() => ({ available: false })),
    endpoints.recommendations.analytics().catch(() => null),
  ]).then(([ev, an]) => { setEvaluation(ev); setAnalytics(an); });
  useEffect(() => { load(); }, []);

  const retrain = async () => {
    setTraining(true);
    try {
      const d = await endpoints.recommendations.train();
      toast('Models retrained on current MongoDB snapshot');
      setEvaluation(d.results || await endpoints.recommendations.evaluation());
      load();
    } catch (err) { toast(err.message, 'error'); }
    finally { setTraining(false); }
  };

  const saveConfig = async () => {
    try { await endpoints.recommendations.config({ content_weight: Number(weight) }); toast('Hybrid weight updated in ML service'); }
    catch (err) { toast(err.message, 'error'); }
  };

  const chartData = evaluation?.comparison ? METRICS.map((m) => ({
    metric: m,
    ...Object.fromEntries(Object.entries(evaluation.comparison).map(([name, v]) => [name.replace(' Filtering', '').replace(' Recommendation', ''), Number(v[m] || 0)])),
  })) : [];

  const summary = analytics?.summary || { totalRequests: 0, totalClicks: 0, totalConversions: 0, ctr: 0 };
  const kpis = [
    { label: 'Impressions', value: summary.totalRequests, hint: 'Recommendation views served', icon: FiEye, color: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
    { label: 'Clicks', value: summary.totalClicks, hint: 'Product clicks from AI picks', icon: FiMousePointer, color: 'bg-accent-500/10 text-accent-600 dark:text-accent-400' },
    { label: 'Conversions', value: summary.totalConversions, hint: 'Completed orders attributed', icon: FiShoppingBag, color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
    { label: 'CTR', value: `${(summary.ctr * 100).toFixed(2)}%`, hint: 'Click-through rate', icon: FiTrendingUp, color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">AI & MACHINE LEARNING</span>
          <h1 className="mt-2 font-display text-2xl font-extrabold">AI recommendations & evaluation</h1>
          <p className="mt-1 text-sm text-ink-500">Live recommendation engagement, model comparison, and offline evaluation metrics (80/20 split).</p>
        </div>
        <button onClick={retrain} disabled={training} className="btn-primary">
          <FiRefreshCw size={16} className={training ? 'animate-spin' : ''} /> {training ? 'Retraining…' : 'Retrain from MongoDB'}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, hint, icon: Icon, color }) => (
          <div key={label} className="card flex items-start justify-between gap-3 p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink-500">{label}</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-navy-900 dark:text-white">{value}</p>
              <p className="mt-1 text-xs text-ink-400">{hint}</p>
            </div>
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${color}`}>
              <Icon size={20} />
            </span>
          </div>
        ))}
      </div>

      {!evaluation?.available ? (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-800 text-white dark:bg-accent-500">
              <FiCpu size={20} />
            </span>
            <div>
              <h2 className="font-display text-base font-bold">Model evaluation snapshot</h2>
              <p className="mt-1 text-sm text-ink-500">No offline evaluation snapshot loaded yet. Retrain from your MongoDB catalog and interactions to generate Precision@K, Recall@K, MAP, and NDCG charts.</p>
            </div>
          </div>
          <button onClick={retrain} disabled={training} className="btn-outline whitespace-nowrap">
            <FiRefreshCw size={15} className={training ? 'animate-spin' : ''} /> Generate snapshot
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5"><p className="text-xs font-bold uppercase text-ink-500">Experiment</p><p className="mt-1 font-mono text-sm font-bold">{evaluation.experiment_id}</p><p className="text-xs text-ink-400">{formatDateTime(evaluation.trained_at)}</p></div>
            <div className="card p-5"><p className="text-xs font-bold uppercase text-ink-500">Dataset</p><p className="mt-1 text-sm font-bold">{evaluation.dataset.products} products · {evaluation.dataset.users} users</p><p className="text-xs text-ink-400">{evaluation.dataset.interactions_train} train / {evaluation.dataset.interactions_test} test</p></div>
            <div className="card p-5"><p className="text-xs font-bold uppercase text-ink-500">Best by NDCG@{evaluation.protocol.k}</p><p className="mt-1 text-sm font-bold text-accent-600">{evaluation.best_model}</p><p className="text-xs text-ink-400">K={evaluation.protocol.k}</p></div>
            <div className="card p-5"><p className="text-xs font-bold uppercase text-ink-500">Rating prediction RMSE</p><p className="mt-1 font-display text-2xl font-extrabold">{evaluation.rating_prediction?.value?.toFixed(4) || '—'}</p><p className="text-xs text-ink-400">{evaluation.rating_prediction?.metric}</p></div>
          </div>
          <div className="card p-6"><h2 className="mb-4 font-display text-base font-bold">Model comparison</h2><div className="h-80"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" /><XAxis dataKey="metric" fontSize={10} /><YAxis fontSize={11} domain={[0, 1]} /><Tooltip /><Legend /><Bar dataKey="Content-Based" fill="#1e293b" radius={[6, 6, 0, 0]} /><Bar dataKey="Collaborative" fill="#f97316" radius={[6, 6, 0, 0]} /><Bar dataKey="Hybrid" fill="#38bdf8" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
          <div className="card p-6"><h2 className="flex items-center gap-2 font-display text-base font-bold"><FiCpu size={17} className="text-accent-500" /> Hybrid fusion weight</h2><p className="mt-1 text-xs text-ink-500">Adjust the content-based weight (collaborative weight = 1 − content weight).</p><div className="mt-4 flex flex-wrap items-center gap-3"><input type="range" min="0.1" max="0.9" step="0.05" value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="w-56 accent-accent-500" /><span className="rounded-lg bg-ink-100 px-2.5 py-1 text-xs font-bold dark:bg-navy-800">{weight.toFixed(2)} content / {(1 - weight).toFixed(2)} collab</span><button onClick={saveConfig} className="btn-outline py-1.5 text-xs">Apply config</button></div></div>
          <div className="card overflow-x-auto p-6"><h2 className="mb-3 font-display text-base font-bold">Protocol & algorithms</h2><pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-ink-50 p-4 text-xs text-ink-600 dark:bg-navy-950 dark:text-ink-300">{JSON.stringify({ protocol: evaluation.protocol, algorithms: evaluation.algorithms }, null, 2)}</pre></div>
        </>
      )}

      <div>
        <h2 className="mb-3 font-display text-base font-bold">Recommendation engine capabilities</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-500/10 text-accent-600 dark:text-accent-400">
                <Icon size={18} />
              </span>
              <h3 className="mt-3 text-sm font-bold text-navy-900 dark:text-white">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-500">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
