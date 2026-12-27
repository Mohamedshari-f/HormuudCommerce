import { useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal } from '../../components/UI.jsx';

export default function Categories() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', icon: '', description: '', sortOrder: 0, isActive: true });
  const load = () => endpoints.catalog.categories().then(setItems).catch(() => {});
  useEffect(() => { load(); }, []);
  const start = (c) => { setForm(c ? { name: c.name, icon: c.icon || '', description: c.description || '', sortOrder: c.sortOrder || 0, isActive: !!c.isActive } : { name: '', icon: '', description: '', sortOrder: 0, isActive: true }); setOpen(true); };
  const submit = async (e) => {
    e.preventDefault();
    try { if (form._id) await endpoints.catalog.updateCategory(form._id, form); else await endpoints.catalog.createCategory(form); toast('Category saved'); setOpen(false); load(); }
    catch (err) { toast(err.message, 'error'); }
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h1 className="font-display text-2xl font-extrabold">Categories</h1><p className="mt-1 text-sm text-ink-500">{items.length} catalog categories</p></div><button onClick={() => start(null)} className="btn-primary"><FiPlus size={16} /> Add category</button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((c) => (
        <div key={c._id} className="card flex items-start justify-between p-5"><div><div className="flex items-center gap-2"><span className="text-2xl">{c.icon || '📦'}</span><h3 className="font-display text-base font-bold">{c.name}</h3></div><p className="mt-2 text-sm text-ink-500">{c.description || '—'}</p><p className="mt-2 text-xs text-ink-400">/{c.slug} · order {c.sortOrder}</p></div>
          <div className="flex gap-1"><button onClick={() => start({ ...c, _id: c._id })} className="btn-ghost p-1.5" aria-label="Edit"><FiEdit2 size={15} /></button><button onClick={async () => { if (!window.confirm(`Delete ${c.name}?`)) return; try { await endpoints.catalog.deleteCategory(c._id); toast('Category deleted'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete"><FiTrash2 size={15} /></button></div>
        </div>
      ))}</div>
      <Modal open={open} onClose={() => setOpen(false)} title={form._id ? 'Edit category' : 'Add category'}>
        <form onSubmit={submit} className="space-y-3">
          <div><label className="label">Name</label><input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3"><div><label className="label">Icon / emoji</label><input className="input" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></div><div><label className="label">Sort order</label><input type="number" className="input" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} /></div></div>
          <div><label className="label">Description</label><textarea rows={2} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          <button className="btn-primary w-full">Save category</button>
        </form>
      </Modal>
    </div>
  );
}
