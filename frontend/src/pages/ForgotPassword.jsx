import { useState } from 'react';
import { Link } from 'react-router-dom';
import { endpoints } from '../services/endpoints.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ForgotPassword() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { const d = await endpoints.auth.forgotPassword({ email }); setSent(d); toast('Reset request handled'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-app flex max-w-md flex-col justify-center py-14">
      <div className="card p-7">
        <h1 className="font-display text-2xl font-extrabold">Reset your password</h1>
        <p className="mt-1 text-sm text-ink-500">Enter your email and we'll generate a time-limited reset token.</p>
        {sent ? (
          <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200">
            <p className="font-bold">{sent.message}</p>
            {sent.delivery?.mode === 'sandbox-log' && <p className="mt-2 text-xs">Sandbox email delivery: no SMTP is configured, so the password-reset URL is logged to the backend console for demonstration testing.</p>}
            <Link to="/login" className="btn-outline mt-4 w-full">Back to sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div><label className="label">Email</label><input type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <button disabled={busy} className="btn-primary w-full">{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
