import { useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal } from '../../components/UI.jsx';

export default function Brands() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', logo: '', isActive: true });
  const load = () => endpoints.catalog.brands().then(setItems).catch(() => {});
  useEffect(() => { load(); }, []);
  const start = (b) => { setForm(b ? { name: b.name, description: b.description || '', logo: b.logo || '', isActive: !!b.isActive, _id: b._id } : { name: '', description: '', logo: '', isActive: true }); setOpen(true); };
  const submit = async (e) => {
    e.preventDefault();
    try { if (form._id) await endpoints.catalog.updateBrand(form._id, form); else await endpoints.catalog.createBrand(form); toast('Brand saved'); setOpen(false); load(); }
    catch (err) { toast(err.message, 'error'); }
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h1 className="font-display text-2xl font-extrabold">Brands</h1><p className="mt-1 text-sm text-ink-500">{items.length} catalog brands</p></div><button onClick={() => start(null)} className="btn-primary"><FiPlus size={16} /> Add brand</button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((b) => (
        <div key={b._id} className="card flex items-start justify-between p-5"><div><h3 className="font-display text-base font-bold">{b.name}</h3><p className="mt-1 text-xs text-ink-400">/{b.slug}</p><p className="mt-2 text-sm text-ink-500">{b.description || '—'}</p></div>
          <div className="flex gap-1"><button onClick={() => start(b)} className="btn-ghost p-1.5" aria-label="Edit"><FiEdit2 size={15} /></button><button onClick={async () => { if (!window.confirm(`Delete ${b.name}?`)) return; try { await endpoints.catalog.deleteBrand(b._id); toast('Brand deleted'); load(); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete"><FiTrash2 size={15} /></button></div>
        </div>
      ))}</div>
      <Modal open={open} onClose={() => setOpen(false)} title={form._id ? 'Edit brand' : 'Add brand'}>
        <form onSubmit={submit} className="space-y-3">
          <div><label className="label">Name</label><input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Logo URL</label><input className="input" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} /></div>
          <div><label className="label">Description</label><textarea rows={2} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          <button className="btn-primary w-full">Save brand</button>
        </form>
      </Modal>
    </div>
  );
}
