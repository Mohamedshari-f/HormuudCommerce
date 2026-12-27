import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiTrash2 } from 'react-icons/fi';
import { endpoints } from '../../services/endpoints.js';
import { useToast } from '../../context/ToastContext.jsx';
import { EmptyState } from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function Notifications() {
  const { toast } = useToast();
  const [data, setData] = useState({ items: [], unread: 0 });
  const load = () => endpoints.notifications.list().then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl font-bold">Notifications</h1><p className="mt-1 text-sm text-ink-500">{data.unread} unread</p></div>{data.unread > 0 && <button onClick={async () => { await endpoints.notifications.markAllRead(); toast('All marked as read'); load(); }} className="btn-outline">Mark all read</button>}</div>
      {data.items.length ? <div className="card divide-y divide-ink-100 dark:divide-navy-800">{data.items.map((n) => (
        <div key={n._id} className={`flex items-start justify-between gap-4 p-4 ${!n.isRead ? 'bg-accent-50/40 dark:bg-navy-800/50' : ''}`}>
          <div className="flex gap-3"><FiBell className={`mt-0.5 shrink-0 ${!n.isRead ? 'text-accent-500' : 'text-ink-400'}`} /><div><p className="font-display text-sm font-bold">{n.title}</p><p className="mt-0.5 text-sm text-ink-600 dark:text-ink-300">{n.message}</p><p className="mt-1 text-xs text-ink-400">{formatDateTime(n.createdAt)}</p>{n.link && <Link to={n.link} className="mt-1 inline-block text-xs font-semibold text-accent-600 hover:underline">Open →</Link>}</div></div>
          <div className="flex gap-1">{!n.isRead && <button onClick={async () => { await endpoints.notifications.markRead(n._id); load(); }} className="btn-ghost px-2 py-1 text-xs">Mark read</button>}<button onClick={async () => { await endpoints.notifications.remove(n._id); load(); }} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete"><FiTrash2 size={15} /></button></div>
        </div>
      ))}</div> : <EmptyState icon="🔔" title="No notifications" description="Order updates, account notices and AI recommendations will appear here." />}
    </div>
  );
}
