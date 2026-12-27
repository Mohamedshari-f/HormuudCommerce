import { useState } from 'react';
import { FiEdit2, FiMapPin, FiPlus, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal } from '../../components/UI.jsx';

const EMPTY = { label: 'home', fullName: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'United States', phone: '', isDefault: false };

export default function Addresses() {
  const { user, addresses, saveAddress, removeAddress } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...EMPTY, fullName: user?.name || '' });
  const [busy, setBusy] = useState(false);

  const start = (address) => {
    setEditing(address?._id || null);
    setForm(address ? { ...EMPTY, ...address } : { ...EMPTY, fullName: user?.name || '' });
    setOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await saveAddress(form, editing); setOpen(false); toast(editing ? 'Address updated' : 'Address added'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h1 className="font-display text-2xl font-bold">Addresses</h1><p className="mt-1 text-sm text-ink-500">Manage saved delivery addresses.</p></div><button onClick={() => start(null)} className="btn-primary"><FiPlus size={16} /> Add address</button></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a._id} className="card p-5">
            <div className="flex items-start justify-between"><div className="flex items-center gap-2"><FiMapPin className="text-accent-500" /><span className="font-display text-sm font-bold uppercase">{a.label}</span>{a.isDefault && <span className="badge bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">Default</span>}</div>
              <div className="flex gap-1"><button onClick={() => start(a)} className="btn-ghost p-1.5" aria-label="Edit"><FiEdit2 size={15} /></button><button onClick={async () => { try { await removeAddress(a._id); toast('Address removed'); } catch (err) { toast(err.message, 'error'); } }} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete"><FiTrash2 size={15} /></button></div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{a.fullName}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.postalCode}<br />{a.country}{a.phone ? `<br />${a.phone}` : ''}</p>
          </div>
        ))}
        {!addresses.length && <p className="text-sm text-ink-500">No saved addresses yet. Add one to speed up checkout.</p>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit address' : 'Add address'}>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Label</label><select className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}><option value="home">Home</option><option value="work">Work</option><option value="other">Other</option></select></div>
            <div><label className="label">Recipient</label><input required className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
            {[['line1', 'Address line 1', true], ['line2', 'Address line 2', false], ['city', 'City', true], ['state', 'State', true], ['postalCode', 'Postal code', true], ['country', 'Country', true], ['phone', 'Phone', false]].map(([key, label, required]) => (
              <div key={key} className={key === 'line1' || key === 'line2' ? 'sm:col-span-2' : ''}><label className="label">{label}</label><input required={required} className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Set as default address</label>
          <button disabled={busy} className="btn-primary w-full">{busy ? 'Saving…' : 'Save address'}</button>
        </form>
      </Modal>
    </div>
  );
}
