import { useEffect, useState } from 'react';
import { FiPlus, FiTrash2 } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal } from '../../components/UI.jsx';
import { formatDate } from '../../utils/format.js';

const EMPTY_COUPON = { code: '', description: '', type: 'percentage', value: 10, minOrderAmount: 0, maxDiscount: 0, usageLimit: 100, expiresAt: '', isActive: true };
const EMPTY_BANNER = { title: '', subtitle: '', ctaText: 'Shop now', link: '/shop', image: '', position: 'promo', sortOrder: 0, isActive: true };

export default function Marketing() {
  const { toast } = useToast();
  const [data, setData] = useState({ coupons: [], banners: [], subscribers: [], couponPerformance: [] });
  const [tab, setTab] = useState('coupons');
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('coupon');
  const [form, setForm] = useState(EMPTY_COUPON);
  const load = () => Promise.all([
    endpoints.marketing.coupons(),
    endpoints.marketing.banners(),
    endpoints.marketing.subscribers(),
    endpoints.marketing.stats(),
  ]).then(([coupons, banners, subscribers, stats]) => setData({ coupons, banners, subscribers, couponPerformance: stats.couponPerformance })).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = type === 'coupon'
        ? { ...form, value: Number(form.value), minOrderAmount: Number(form.minOrderAmount), maxDiscount: Number(form.maxDiscount), usageLimit: Number(form.usageLimit), expiresAt: form.expiresAt || undefined }
        : { ...form, sortOrder: Number(form.sortOrder) };
      if (type === 'coupon') await endpoints.marketing.createCoupon(payload); else await endpoints.marketing.createBanner(payload);
      toast(`${type} created`);
      setOpen(false);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl font-extrabold">Marketing</h1><p className="mt-1 text-sm text-ink-500">{data.coupons.length} coupons · {data.banners.length} banners · {data.subscribers.length} newsletter subscribers</p></div><button onClick={() => { setType(tab === 'banners' ? 'banner' : 'coupon'); setForm(type === 'banner' ? EMPTY_BANNER : EMPTY_COUPON); setOpen(true); }} className="btn-primary"><FiPlus size={16} /> Create {type}</button></div>
      <div className="flex gap-2">{[['coupons', 'Coupons'], ['banners', 'Banners'], ['subscribers', 'Newsletter'], ['performance', 'Coupon usage']].map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === key ? 'bg-navy-800 text-white dark:bg-accent-500' : 'border border-ink-300 dark:border-navy-700'}`}>{label}</button>)}</div>
      {tab === 'coupons' && <div className="card overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-ink-100 text-xs uppercase text-ink-500 dark:border-navy-800"><tr><th className="p-4">Code</th><th>Type</th><th>Value</th><th>Used / Limit</th><th>Deadline</th><th>Status</th><th></th></tr></thead><tbody className="divide-y divide-ink-100 dark:divide-navy-800">{data.coupons.map((c) => {
        const isExpired = c.expiresAt && new Date(c.expiresAt) < new Date();
        return (
          <tr key={c._id}>
            <td className="p-4 font-bold">{c.code}<p className="text-xs font-normal text-ink-500">{c.description}</p></td>
            <td className="capitalize">{c.type}</td>
            <td className="font-semibold text-accent-600 dark:text-accent-400">{c.type === 'percentage' ? `${c.value}%` : `$${c.value}`}</td>
            <td>{c.usedCount}/{c.usageLimit || '∞'}</td>
            <td className="text-xs text-ink-500">{c.expiresAt ? formatDate(c.expiresAt) : 'No limit'}</td>
            <td>{isExpired ? <span className="badge bg-amber-100 text-amber-800">Expired</span> : c.isActive ? <span className="badge bg-emerald-100 text-emerald-700">Active</span> : <span className="badge bg-rose-100 text-rose-700">Inactive</span>}</td>
            <td className="p-4 text-right"><button onClick={async () => { if (!window.confirm(`Delete ${c.code}?`)) return; await endpoints.marketing.deleteCoupon(c._id); toast('Coupon deleted'); load(); }} className="btn-ghost p-1.5 text-rose-500"><FiTrash2 size={15} /></button></td>
          </tr>
        );
      })}</tbody></table></div>}
      {tab === 'banners' && <div className="grid gap-4 sm:grid-cols-2">{data.banners.map((b) => <div key={b._id} className="card p-5"><div className="flex justify-between"><span className="badge bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">{b.position}</span><button onClick={async () => { await endpoints.marketing.deleteBanner(b._id); toast('Banner deleted'); load(); }} className="btn-ghost p-1 text-rose-500"><FiTrash2 size={15} /></button></div><h3 className="mt-2 font-display font-bold">{b.title}</h3><p className="mt-1 text-sm text-ink-500">{b.subtitle}</p><p className="mt-2 text-xs text-ink-400">{b.ctaText} → {b.link}</p></div>)}</div>}
      {tab === 'subscribers' && <div className="card divide-y divide-ink-100 dark:divide-navy-800">{data.subscribers.map((s) => <div key={s._id} className="flex items-center justify-between p-4 text-sm"><div><p className="font-semibold">{s.email}</p><p className="text-xs text-ink-400">{s.source} · {formatDate(s.createdAt)}</p></div><button onClick={async () => { await endpoints.marketing.deleteSubscriber(s._id); toast('Subscriber removed'); load(); }} className="btn-ghost p-1.5 text-rose-500"><FiTrash2 size={15} /></button></div>)}</div>}
      {tab === 'performance' && <div className="card p-5">{data.couponPerformance.length ? data.couponPerformance.map((c, i) => <div key={i} className="flex flex-wrap justify-between gap-2 border-b border-ink-100 py-2 text-sm last:border-0 dark:border-navy-800"><span className="font-bold">{c._id}</span><span>{c.orders} orders · revenue ${Number(c.revenue).toFixed(2)} · discount ${Number(c.discount).toFixed(2)}</span></div>) : <p className="text-sm text-ink-500">No coupon usage recorded yet.</p>}</div>}
      <Modal open={open} onClose={() => setOpen(false)} title={`Create ${type}`}>
        <form onSubmit={submit} className="space-y-4">
          {type === 'coupon' ? <>
            <div><label className="label">Coupon code</label><input required placeholder="e.g. SAVE20" className="input uppercase font-bold tracking-wider" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
            <div><label className="label">Description</label><input placeholder="e.g. Holiday promotion discount" className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Discount type</label>
                <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed ($)</option>
                </select>
              </div>
              <div>
                <label className="label">{form.type === 'percentage' ? 'Percentage (%)' : 'Amount ($)'}</label>
                <input type="number" step="any" min="1" max={form.type === 'percentage' ? 100 : undefined} required className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Min order ($)</label><input type="number" min="0" className="input" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} /></div>
              <div><label className="label">Max discount ($)</label><input type="number" min="0" className="input" placeholder="0 = unlimited" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <label className="label mb-0">Usage limit</label>
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-accent-600">
                    <input
                      type="checkbox"
                      checked={Number(form.usageLimit) === 0}
                      onChange={(e) => setForm({ ...form, usageLimit: e.target.checked ? 0 : 100 })}
                    />
                    Unlimited
                  </label>
                </div>
                <input
                  type="number"
                  min="1"
                  disabled={Number(form.usageLimit) === 0}
                  placeholder={Number(form.usageLimit) === 0 ? 'Unlimited until deadline' : 'e.g. 100'}
                  className="input mt-1 disabled:opacity-60"
                  value={Number(form.usageLimit) === 0 ? '' : form.usageLimit}
                  onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Deadline (expiry date)</label>
                <input type="date" className="input" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active immediately
            </label>
          </> : <>
            <div><label className="label">Title</label><input required className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="label">Subtitle</label><input className="input" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Position</label><select className="input" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}><option value="hero">Hero</option><option value="promo">Promo</option><option value="category">Category</option></select></div><div><label className="label">CTA text</label><input className="input" value={form.ctaText} onChange={(e) => setForm({ ...form, ctaText: e.target.value })} /></div></div>
            <div><label className="label">Link</label><input className="input" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} /></div>
            <div><label className="label">Image URL</label><input className="input" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></div>
          </>}
          <button className="btn-primary w-full py-2.5">Create {type}</button>
        </form>
      </Modal>
    </div>
  );
}
