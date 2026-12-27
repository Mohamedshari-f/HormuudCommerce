import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) { toast('Passwords do not match', 'error'); return; }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) || form.password.length < 8) { toast('Password needs 8+ chars, a letter and a number', 'error'); return; }
    setBusy(true);
    try {
      const user = await register({ name: form.name, email: form.email, phone: form.phone, password: form.password });
      toast(`Account created successfully — welcome, ${user.name.split(' ')[0]}!`);
      setCreatedUser(user);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-app flex max-w-md flex-col justify-center py-14">
      <div className="card p-7">
        <h1 className="font-display text-center text-2xl font-extrabold">Create your account</h1>
        <p className="mt-1 text-center text-sm text-ink-500">Save favorites, track orders, and enjoy personalized picks.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {[['name', 'Full name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone (optional)', 'tel'], ['password', 'Password (8+ chars, letter & number)', 'password'], ['confirm', 'Confirm password', 'password']].map(([key, label, type]) => (
            <div key={key}><label className="label">{label}</label><input type={type} required={key !== 'phone'} className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
          ))}
          <button disabled={busy} className="btn-primary w-full py-3">{busy ? 'Creating account…' : 'Create account'}</button>
        </form>
        <p className="mt-5 text-center text-sm text-ink-500">Already have an account? <Link to="/login" className="font-bold text-accent-600 hover:underline">Sign in</Link></p>
      </div>

      {createdUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-sm p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
              <FiCheckCircle size={30} />
            </span>
            <h2 className="mt-4 font-display text-xl font-extrabold text-navy-900 dark:text-white">Successfully created!</h2>
            <p className="mt-2 text-sm text-ink-500">
              Welcome, <strong>{createdUser.name}</strong>. Your account is ready to use.
            </p>
            <button onClick={() => navigate('/account')} className="btn-primary mt-5 w-full py-2.5">
              Continue to my account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
