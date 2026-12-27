import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiLock, FiShield } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Login() {
  const [params] = useSearchParams();
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(form);
      toast(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(params.get('redirect') || (user.role === 'admin' ? '/admin' : '/account'));
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-app flex max-w-md flex-col justify-center py-14">
      <div className="card p-7">
        <div className="mb-6 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-white dark:bg-accent-500"><FiLock size={22} /></span><h1 className="mt-3 font-display text-2xl font-extrabold">Sign in to Aurora</h1><p className="mt-1 text-sm text-ink-500">Access your orders, wishlist and AI recommendations.</p></div>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">Email</label><input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></div>
          <div><label className="label">Password</label><input type="password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" /></div>
          <button disabled={busy} className="btn-primary w-full py-3">{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="mt-4 flex items-center justify-between text-xs">
          <Link to="/forgot-password" className="font-semibold text-navy-700 hover:text-accent-600 dark:text-accent-400">Forgot password?</Link>
        </div>
        <div className="mt-6 rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs dark:border-navy-800 dark:bg-navy-950"><p className="font-bold">Demo customer account</p><p className="mt-1 text-ink-500">elena@demo.aurora.local / DemoPass123</p></div>
        <p className="mt-5 text-center text-sm text-ink-500">New here? <Link to="/register" className="font-bold text-accent-600 hover:underline">Create an account</Link></p>
      </div>
    </div>
  );
}
