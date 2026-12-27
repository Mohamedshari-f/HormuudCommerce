import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FiAlertTriangle, FiCheckCircle, FiPackage } from 'react-icons/fi';
import { endpoints } from '../services/endpoints.js';
import { StatusBadge } from '../components/UI.jsx';
import { currency, formatDateTime } from '../utils/format.js';

export default function OrderConfirmation() {
  const { id } = useParams();
  const { state } = useLocation();
  const [order, setOrder] = useState(state?.order || null);
  const [payment, setPayment] = useState(state?.payment || null);

  useEffect(() => {
    if (!order) endpoints.orders.get(id).then((d) => { setOrder(d.order); setPayment(d.payment); }).catch(() => {});
  }, [id]);

  if (!order) return <div className="container-app py-12"><div className="skeleton h-64 w-full" /></div>;

  return (
    <div className="container-app max-w-4xl py-10">
      <div className="card p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40"><FiCheckCircle size={34} /></div>
        <h1 className="mt-5 font-display text-3xl font-extrabold">Order placed</h1>
        <p className="mt-2 text-sm text-ink-500">Order number <strong className="text-navy-900 dark:text-white">{order.orderNumber}</strong> · {formatDateTime(order.createdAt)}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
        </div>
        {order.paymentStatus === 'sandbox_authorized' && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-left text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            <FiAlertTriangle className="shrink-0 text-base" />
            <span><strong>Sandbox order:</strong> no real payment was charged. Payment status is recorded as <code>sandbox_authorized</code> and flagged as demonstration data.</span>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/account/orders" className="btn-primary"><FiPackage size={16} /> View my orders</Link>
          <Link to="/shop" className="btn-outline">Continue shopping</Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-base font-bold">Items</h2>
          <div className="mt-4 space-y-3">
            {order.items?.map((item) => (
              <div key={item._id || item.product} className="flex items-center justify-between gap-3 text-sm">
                <div><p className="font-semibold">{item.name}</p><p className="text-xs text-ink-500">Qty {item.quantity}{item.variantName ? ` · ${item.variantName}` : ''}</p></div>
                <span className="font-bold">{currency(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-ink-100 pt-3 text-lg font-extrabold dark:border-navy-800">Total: {currency(order.totals?.total)}</div>
        </div>
        <div className="card p-5">
          <h2 className="font-display text-base font-bold">Delivery</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{order.shippingAddress?.fullName}<br />{order.shippingAddress?.line1}{order.shippingAddress?.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />{order.shippingAddress?.city}, {order.shippingAddress?.state} {order.shippingAddress?.postalCode}<br />{order.shippingAddress?.country}</p>
          <p className="mt-3 text-xs text-ink-500">Shipping: {order.shippingMethod} · Payment: {order.paymentMethod}{payment?.providerReference ? ` · Ref ${payment.providerReference}` : ''}</p>
        </div>
      </div>
    </div>
  );
}
