import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { endpoints } from '../services/endpoints.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: params.get('email') || '', token: params.get('token') || '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    if (form.password !== form.confirm) { toast('Passwords do not match', 'error'); return; }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) || form.password.length < 8) { toast('Password needs 8+ chars, a letter and a number', 'error'); return; }
    setBusy(true);
    try {
      await endpoints.auth.resetPassword({ email: form.email, token: form.token, password: form.password });
      toast('Password updated — you can now sign in');
      navigate('/login');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-app flex max-w-md flex-col justify-center py-14">
      <div className="card p-7">
        <h1 className="font-display text-2xl font-extrabold">Choose a new password</h1>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div><label className="label">Email</label><input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Reset token</label><input required className="input" value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} /></div>
          <div><label className="label">New password</label><input type="password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div><label className="label">Confirm password</label><input type="password" required className="input" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></div>
          <button disabled={busy} className="btn-primary w-full">{busy ? 'Updating…' : 'Update password'}</button>
        </form>
        <p className="mt-4 text-center text-xs text-ink-500"><Link to="/forgot-password" className="underline">Request a new token</Link></p>
      </div>
    </div>
  );
}
