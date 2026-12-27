import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiShield } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function AdminLogin() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { const u = await login(form, true); toast(`Admin console · ${u.name}`); navigate('/admin'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-app flex max-w-md flex-col justify-center py-14">
      <div className="card p-7">
        <div className="mb-6 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-white dark:bg-accent-500"><FiShield size={22} /></span><h1 className="mt-3 font-display text-2xl font-extrabold">Administrator login</h1><p className="mt-1 text-sm text-ink-500">Separate RBAC-protected console for catalog, orders, marketing and ML operations.</p></div>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">Admin email</label><input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Password</label><input type="password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button disabled={busy} className="btn-primary w-full py-3">{busy ? 'Signing in…' : 'Enter admin console'}</button>
        </form>
        <p className="mt-5 text-center text-xs text-ink-500"><Link to="/login" className="font-semibold text-accent-600 hover:underline">Customer sign in</Link></p>
      </div>
    </div>
  );
}
