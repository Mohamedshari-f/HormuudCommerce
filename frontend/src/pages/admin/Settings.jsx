import { useEffect, useState } from 'react';
import { FiImage, FiUpload } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import CountrySelect from '../../components/CountrySelect.jsx';

export default function Settings() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [group, setGroup] = useState('store');
  const [draft, setDraft] = useState(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => { endpoints.admin.settings().then(setData).catch(() => {}); }, []);
  useEffect(() => { if (data?.settings?.[group]) setDraft({ ...data.settings[group] }); }, [data, group]);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await endpoints.catalog.uploadImages([file]);
      const url = res?.urls?.[0] || res?.[0];
      if (url) {
        setDraft((d) => ({ ...d, logo: url }));
        toast('Logo uploaded — click Save store settings to apply');
      } else {
        toast('Upload succeeded but no URL returned', 'error');
      }
    } catch (err) {
      toast(err.message || 'Logo upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    try {
      const value = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, typeof v === 'string' && v !== '' && !Number.isNaN(Number(v)) && ['ratePercent', 'freeThreshold', 'defaultRate', 'contentWeight', 'collaborativeWeight', 'neighbors', 'topK'].includes(k) ? Number(v) : v]));
      const updated = await endpoints.admin.updateSettings(group, value);
      setData((d) => ({ ...d, settings: { ...d.settings, [group]: updated } }));
      toast(`${group} settings saved`);
    } catch (err) { toast(err.message, 'error'); }
  };

  if (!data || !draft) return <div className="skeleton h-72 w-full" />;
  const groups = Object.keys(data.settings);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Company & system settings</h1>
        <p className="mt-1 text-sm text-ink-500">Manage company profile, logo, store details, country, tax, shipping, and recommendation settings.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${group === g ? 'bg-navy-800 text-white dark:bg-accent-500' : 'border border-ink-300 dark:border-navy-700'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="card max-w-3xl space-y-5 p-6">
        <h2 className="font-display text-lg font-bold capitalize">{group}</h2>

        {group === 'store' && (
          <div className="rounded-xl border border-ink-200 bg-ink-50/70 p-4 dark:border-navy-800 dark:bg-navy-950/60">
            <label className="label">Company logo</label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-ink-200 bg-white dark:border-navy-700 dark:bg-navy-900">
                {draft.logo ? (
                  <img src={draft.logo} alt="Company logo" className="h-full w-full object-contain p-1.5" />
                ) : (
                  <FiImage size={26} className="text-ink-400" />
                )}
              </div>
              <div className="min-w-[220px] flex-1 space-y-2">
                <label className="btn-outline inline-flex cursor-pointer items-center gap-2 py-2 text-xs">
                  <FiUpload size={14} /> {uploading ? 'Uploading…' : 'Upload logo image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploading} />
                </label>
                <input
                  type="text"
                  className="input text-xs"
                  placeholder="Or paste logo image URL (https://…)"
                  value={draft.logo ?? ''}
                  onChange={(e) => setDraft({ ...draft, logo: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {Object.entries(draft).filter(([key]) => !(group === 'store' && key === 'logo')).map(([key, value]) => {
          const isCountry = key.toLowerCase().includes('country');
          const isImage = key.toLowerCase().includes('logo') || key.toLowerCase().includes('image');
          return (
            <div key={key}>
              <label className="label">{key.replace(/([A-Z])/g, ' $1').toLowerCase()}</label>
              {typeof value === 'boolean' ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={value} onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })} /> Enabled
                </label>
              ) : isCountry ? (
                <CountrySelect value={value ?? ''} onChange={(val) => setDraft({ ...draft, [key]: val })} />
              ) : (
                <div className="space-y-2">
                  <input
                    type={typeof value === 'number' ? 'number' : 'text'}
                    step="any"
                    className="input"
                    value={value ?? ''}
                    onChange={(e) => setDraft({ ...draft, [key]: typeof value === 'number' ? Number(e.target.value) : e.target.value })}
                  />
                  {isImage && value ? (
                    <img src={value} alt={key} className="h-16 w-auto rounded-lg border border-ink-200 object-contain p-1 dark:border-navy-700" />
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
        <button onClick={save} className="btn-primary">Save {group} settings</button>
      </div>
      {data.paymentConfig && (
        <div className="card flex max-w-3xl flex-wrap items-center justify-between gap-2 p-5 text-sm">
          <div>
            <p className="font-bold">Payment mode</p>
            <p className="text-xs text-ink-500">
              {data.paymentConfig.mode === 'stripe' ? 'Live Stripe checkout enabled' : 'Demo / sandbox mode active'}
            </p>
          </div>
          <span className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold uppercase dark:bg-navy-800">
            {data.paymentConfig.mode}
          </span>
        </div>
      )}
    </div>
  );
}
