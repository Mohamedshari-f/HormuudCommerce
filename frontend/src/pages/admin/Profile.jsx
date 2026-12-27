import { useEffect, useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import { formatDateTime } from '../../utils/format.js';

export default function Profile() {
  const [admin, setAdmin] = useState(null);
  const [payment, setPayment] = useState(null);
  useEffect(() => {
    Promise.all([endpoints.admin.profile(), endpoints.orders.paymentConfig()]).then(([a, p]) => { setAdmin(a); setPayment(p); }).catch(() => {});
  }, []);
  return (
    <div className="max-w-3xl space-y-5">
      <div><h1 className="font-display text-2xl font-extrabold">Admin profile</h1><p className="mt-1 text-sm text-ink-500">Authenticated administrator identity and active payment configuration.</p></div>
      {admin && <div className="card p-6 space-y-2 text-sm"><p className="font-display text-lg font-bold">{admin.name}</p><p className="text-ink-500">{admin.email}</p><p className="text-ink-500">Role: <span className="badge bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-accent-300">{admin.role}</span></p><p className="text-xs text-ink-400">Last login: {formatDateTime(admin.lastLoginAt)}</p></div>}
      {payment && (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-6 text-sm">
          <div>
            <h2 className="font-display font-bold">Payment status</h2>
            <p className="mt-1 text-xs text-ink-500">
              {payment.mode === 'stripe' ? 'Live payment gateway is active.' : 'Test checkout mode is currently active.'}
            </p>
          </div>
          <span className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold uppercase dark:bg-navy-800">
            {payment.mode}
          </span>
        </div>
      )}
    </div>
  );
}
