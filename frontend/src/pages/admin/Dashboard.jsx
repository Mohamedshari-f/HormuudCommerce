import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiAlertTriangle, FiCpu, FiDollarSign, FiPackage, FiShoppingCart, FiTrendingUp, FiUsers } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { StatusBadge } from '../../components/UI.jsx';
import { currency, formatDate } from '../../utils/format.js';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [recStats, setRecStats] = useState(null);
  useEffect(() => {
    endpoints.admin.dashboard().then(setData).catch(() => {});
    endpoints.recommendations.analytics().then(setRecStats).catch(() => {});
  }, []);
  if (!data) return <div className="skeleton h-96 w-full" />;
  const k = data.kpis;
  const kpis = [
    ['Revenue', currency(k.totalRevenue), FiDollarSign],
    ['Total orders', k.totalOrders, FiShoppingCart],
    ['Customers', k.totalCustomers, FiUsers],
    ['Products', k.totalProducts, FiPackage],
    ['Pending orders', k.pendingOrders, FiAlertTriangle],
    ['Low stock', k.lowStockCount, FiAlertTriangle],
  ];
  const customerPie = [
    { name: 'Active', value: data.customerStats.active },
    { name: 'Inactive', value: data.customerStats.inactive },
  ];
  const maxUnits = Math.max(1, ...(data.topProducts || []).map((p) => p.units || 0));
  const aiSummary = recStats?.summary || { totalRequests: 0, totalClicks: 0, totalConversions: 0, ctr: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Admin overview</h1>
          <p className="mt-1 text-sm text-ink-500">Live store metrics, order activity, and AI recommendation insights.</p>
        </div>
        <Link to="/admin/recommendations" className={`badge ${data.mlService?.ready ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-700 dark:bg-navy-800 dark:text-ink-200'}`}>
          <FiCpu size={13} /> AI Engine {data.mlService?.ready ? 'Active' : 'Ready'}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map(([label, value, Icon]) => (
          <div key={label} className="card flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{label}</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-navy-900 dark:text-white">{value}</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-accent-400">
              <Icon size={20} />
            </span>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <FiTrendingUp size={17} className="text-accent-500" /> AI & ML recommendation insights
          </h2>
          <Link to="/admin/recommendations" className="text-xs font-semibold text-accent-600 hover:underline">Open AI analytics →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['AI Impressions', aiSummary.totalRequests],
            ['AI Clicks', aiSummary.totalClicks],
            ['AI Conversions', aiSummary.totalConversions],
            ['CTR', `${(aiSummary.ctr * 100).toFixed(2)}%`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-ink-100 bg-ink-50/70 p-3.5 dark:border-navy-800 dark:bg-navy-950/60">
              <p className="text-[11px] font-bold uppercase text-ink-500">{label}</p>
              <p className="mt-1 font-display text-xl font-extrabold text-navy-900 dark:text-white">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-display text-base font-bold">Monthly revenue</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v) => currency(v)} />
                <Bar dataKey="revenue" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-display text-base font-bold">Customer status</h2>
          <div className="mt-4 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={customerPie} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75}>
                  {customerPie.map((_, i) => <Cell key={i} fill={['#1e293b', '#f97316'][i]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex justify-center gap-4 text-xs">
            {customerPie.map((c, i) => (
              <span key={c.name} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: ['#1e293b', '#f97316'][i] }} />
                {c.name}: {c.value}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Top products & AI demand score</h2>
            <Link to="/admin/products" className="text-xs font-semibold text-accent-600">Manage →</Link>
          </div>
          <div className="space-y-3">
            {data.topProducts.map((p, i) => {
              const score = Math.round(((p.units || 0) / maxUnits) * 100);
              return (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-xs font-bold text-ink-400">{i + 1}</span>
                  <img src={p.image} alt="" className="h-9 w-9 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ink-100 dark:bg-navy-800">
                        <div className="h-full rounded-full bg-accent-500" style={{ width: `${score}%` }} />
                      </div>
                      <span className="text-[11px] font-semibold text-accent-600 dark:text-accent-400">AI score {score}%</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{currency(p.revenue)}</p>
                    <p className="text-xs text-ink-500">{p.units} sold</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-accent-600">All orders →</Link>
          </div>
          <div className="space-y-3">
            {data.recentOrders.map((o) => (
              <div key={o._id} className="flex items-center justify-between gap-3 border-b border-ink-100 pb-2.5 last:border-0 dark:border-navy-800">
                <div>
                  <p className="text-sm font-bold">{o.orderNumber}</p>
                  <p className="text-xs text-ink-500">{o.user?.name || 'Guest'} · {formatDate(o.createdAt)}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={o.status} />
                  <p className="mt-0.5 text-sm font-bold">{currency(o.total)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {data.lowStockProducts?.length > 0 && (
        <div className="card border-amber-300 p-5 dark:border-amber-900/50">
          <h2 className="font-display text-base font-bold text-amber-700 dark:text-amber-300">Low stock alerts</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.lowStockProducts.map((p) => (
              <span key={p._id} className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                {p.name} · {p.stock} left
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
