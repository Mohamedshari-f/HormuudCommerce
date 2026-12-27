import { useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiTrash2, FiUpload } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, Pagination, StatusBadge } from '../../components/UI.jsx';
import { currency } from '../../utils/format.js';

const EMPTY = { name: '', sku: '', shortDescription: '', description: '', category: '', brand: '', price: '', compareAtPrice: '', stock: '', lowStockThreshold: '8', imagesText: '', tags: '', isFeatured: false, isNewArrival: false, isActive: true };

export default function Products() {
  const { toast } = useToast();
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [facets, setFacets] = useState({ categories: [], brands: [] });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);

  const load = () => endpoints.catalog.adminList({ q, page, limit: 15 }).then(setData).catch(() => {});
  useEffect(() => { load(); }, [q, page]);
  useEffect(() => { endpoints.catalog.facets().then(setFacets).catch(() => {}); }, []);

  const start = (product) => {
    setEditing(product?._id || null);
    setForm(product ? {
      name: product.name, sku: product.sku, shortDescription: product.shortDescription || '',
      description: product.description, category: product.category?._id || product.category, brand: product.brand?._id || product.brand,
      price: product.price, compareAtPrice: product.compareAtPrice || '', stock: product.stock,
      lowStockThreshold: product.lowStockThreshold ?? 8, imagesText: (product.images || []).join('\n'),
      tags: (product.tags || []).join(', '), isFeatured: !!product.isFeatured, isNewArrival: !!product.isNewArrival, isActive: !!product.isActive,
    } : { ...EMPTY, category: facets.categories[0]?._id || '', brand: facets.brands[0]?._id || '' });
    setOpen(true);
  };

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const { urls } = await endpoints.catalog.uploadImages(files);
      setForm((f) => ({ ...f, imagesText: [...f.imagesText.split('\n').filter(Boolean), ...urls].join('\n') }));
      toast(`${urls.length} image(s) uploaded`);
    } catch (err) { toast(err.message, 'error'); }
    finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name, sku: form.sku, shortDescription: form.shortDescription, description: form.description,
      category: form.category, brand: form.brand, price: Number(form.price), compareAtPrice: Number(form.compareAtPrice || 0),
      stock: Number(form.stock), lowStockThreshold: Number(form.lowStockThreshold || 8),
      images: form.imagesText.split('\n').map((s) => s.trim()).filter(Boolean),
      tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
      isFeatured: form.isFeatured, isNewArrival: form.isNewArrival, isActive: form.isActive,
    };
    try {
      if (editing) await endpoints.catalog.update(editing, payload); else await endpoints.catalog.create(payload);
      toast(editing ? 'Product updated' : 'Product created');
      setOpen(false);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl font-extrabold">Products</h1><p className="mt-1 text-sm text-ink-500">{data.pagination.total} SKUs · hybrid TF-IDF vectors rebuild on retraining</p></div><button onClick={() => start(null)} className="btn-primary"><FiPlus size={16} /> Add product</button></div>
      <input className="input max-w-sm" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name, SKU, description…" />
      <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-ink-100 text-xs uppercase text-ink-500 dark:border-navy-800"><tr><th className="p-4">Product</th><th>SKU</th><th>Category / Brand</th><th>Price</th><th>Stock</th><th>Status</th><th className="p-4 text-right">Actions</th></tr></thead>
        <tbody className="divide-y divide-ink-100 dark:divide-navy-800">{data.items.map((p) => (
          <tr key={p._id}>
            <td className="flex items-center gap-3 p-4"><img src={p.images?.[0]} alt="" className="h-10 w-10 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><span className="font-semibold">{p.name}</span></td>
            <td className="text-xs text-ink-500">{p.sku}</td>
            <td className="text-xs text-ink-500">{p.category?.name} / {p.brand?.name}</td>
            <td className="font-bold">{currency(p.price)}</td>
            <td className={p.stock <= p.lowStockThreshold ? 'font-bold text-amber-600' : ''}>{p.stock}</td>
            <td><span className={`badge ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{p.isActive ? 'Active' : 'Inactive'}</span>{p.isDemo && <StatusBadge status="pending" />}</td>
            <td className="p-4 text-right"><button onClick={() => start(p)} className="btn-ghost p-1.5" aria-label="Edit"><FiEdit2 size={15} /></button><button onClick={async () => { if (!window.confirm(`Delete ${p.name}?`)) return; try { await endpoints.catalog.remove(p._id); toast('Product deleted'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete"><FiTrash2 size={15} /></button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit product' : 'Add product'} wide>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {[['name', 'Name', true], ['sku', 'SKU', true], ['category', 'Category', 'select'], ['brand', 'Brand', 'select'], ['price', 'Price ($)', 'number'], ['compareAtPrice', 'Compare-at price ($)', 'number'], ['stock', 'Stock', 'number'], ['lowStockThreshold', 'Low stock threshold', 'number'], ['shortDescription', 'Short description', false]].map(([key, label, kind]) => (
              <div key={key} className={key === 'shortDescription' ? 'sm:col-span-2' : ''}>
                <label className="label">{label}</label>
                {kind === 'select' ? (
                  <select required className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
                    {(key === 'category' ? facets.categories : facets.brands).map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}
                  </select>
                ) : <input required={kind === true || key === 'name' || key === 'sku' || key === 'price' || key === 'stock'} type={kind === 'number' ? 'number' : 'text'} step="any" className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />}
              </div>
            ))}
            <div className="sm:col-span-2"><label className="label">Description</label><textarea required minLength={10} rows={3} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">Image URLs (one per line)</label><textarea required rows={2} className="input" value={form.imagesText} onChange={(e) => setForm({ ...form, imagesText: e.target.value })} placeholder="https://…" /><label className="btn-outline mt-2 cursor-pointer py-1.5 text-xs"><FiUpload size={14} /> {uploading ? 'Uploading…' : 'Upload local images'} <input type="file" accept="image/*" multiple hidden onChange={upload} /></label></div>
            <div className="sm:col-span-2"><label className="label">Tags (comma separated)</label><input className="input" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">{[['isFeatured', 'Featured'], ['isNewArrival', 'New arrival'], ['isActive', 'Active']].map(([key, label]) => <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} /> {label}</label>)}</div>
          <button className="btn-primary w-full">{editing ? 'Save product' : 'Create product'}</button>
        </form>
      </Modal>
    </div>
  );
}
