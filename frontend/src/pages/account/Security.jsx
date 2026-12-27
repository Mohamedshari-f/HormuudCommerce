import { useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function Security() {
  const { toast } = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) { toast('New passwords do not match', 'error'); return; }
    if (!/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword) || form.newPassword.length < 8) { toast('Password needs 8+ chars, a letter and a number', 'error'); return; }
    setBusy(true);
    try {
      await endpoints.auth.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password changed');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="card max-w-xl p-6">
      <h1 className="font-display text-2xl font-bold">Security</h1>
      <p className="mt-1 text-sm text-ink-500">Change your account password.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {[['currentPassword', 'Current password'], ['newPassword', 'New password'], ['confirm', 'Confirm new password']].map(([key, label]) => (
          <div key={key}><label className="label">{label}</label><input type="password" required className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
        ))}
        <button disabled={busy} className="btn-primary">{busy ? 'Updating…' : 'Change password'}</button>
      </form>
    </div>
  );
}
