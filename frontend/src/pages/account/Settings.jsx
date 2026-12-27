import { useEffect, useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function Settings() {
  const { user, refresh } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [prefs, setPrefs] = useState({ emailNotifications: true, recommendationEmails: false });

  useEffect(() => { if (user?.preferences) setPrefs({ emailNotifications: user.preferences.emailNotifications ?? true, recommendationEmails: user.preferences.recommendationEmails ?? false }); }, [user?.preferences]);

  const save = async (next) => {
    setPrefs(next);
    try { await endpoints.notifications.preferences(next); await refresh(); toast('Preferences saved'); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="font-display text-2xl font-bold">Settings</h1><p className="mt-1 text-sm text-ink-500">Control appearance and notification preferences.</p></div>
      <div className="card p-5">
        <h2 className="font-display text-base font-bold">Appearance</h2>
        <div className="mt-3 flex gap-2">{['light', 'dark'].map((t) => <button key={t} onClick={() => { setTheme(t); toast(`${t} theme applied`); }} className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize ${theme === t ? 'border-navy-800 bg-navy-800 text-white dark:border-accent-500 dark:bg-accent-500' : 'border-ink-300 dark:border-navy-700'}`}>{t}</button>)}</div>
      </div>
      <div className="card space-y-4 p-5">
        <h2 className="font-display text-base font-bold">Notifications</h2>
        <label className="flex items-center justify-between gap-4 text-sm"><span>Order and account email notifications</span><input type="checkbox" checked={prefs.emailNotifications} onChange={(e) => save({ ...prefs, emailNotifications: e.target.checked })} /></label>
        <label className="flex items-center justify-between gap-4 text-sm"><span>Personalized recommendation emails</span><input type="checkbox" checked={prefs.recommendationEmails} onChange={(e) => save({ ...prefs, recommendationEmails: e.target.checked })} /></label>
      </div>
      <div className="card border-amber-200 bg-amber-50/60 p-5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-900/15 dark:text-amber-200">
        <strong>Demonstration environment:</strong> catalog, users, interactions and reviews are seeded demo data; checkout runs in explicit sandbox mode and performs no real payment.
      </div>
    </div>
  );
}
