import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiAlertTriangle, FiCheckCircle, FiCreditCard, FiLock, FiTruck } from 'react-icons/fi';
import { endpoints } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { currency } from '../utils/format.js';
import CountrySelect from '../components/CountrySelect.jsx';

export default function Checkout() {
  const { user, addresses } = useAuth();
  const { cart } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [addressId, setAddressId] = useState('new');
  const [form, setForm] = useState({
    fullName: user?.name || '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'United States', phone: user?.phone || '',
  });
  const [shippingMethod, setShippingMethod] = useState('standard');
  const [paymentMethod] = useState('sandbox');
  const [sandboxAcknowledged, setSandboxAcknowledged] = useState(false);
  const [stripeMethodId, setStripeMethodId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    endpoints.orders.paymentConfig().then(setPaymentConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (addresses.length) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setAddressId(def._id);
      setForm({ fullName: def.fullName, line1: def.line1, line2: def.line2 || '', city: def.city, state: def.state, postalCode: def.postalCode, country: def.country, phone: def.phone || '' });
    }
  }, [addresses.length]);

  const selectAddress = (id) => {
    setAddressId(id);
    if (id === 'new') return;
    const a = addresses.find((x) => x._id === id);
    if (a) setForm({ fullName: a.fullName, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state, postalCode: a.postalCode, country: a.country, phone: a.phone || '' });
  };

  const shippingPrice = (cart?.subtotal || 0) >= 150 ? 0 : (shippingMethod === 'express' ? 14.99 : shippingMethod === 'overnight' ? 29.99 : 6.99);
  const total = (cart?.total || 0) + shippingPrice - (cart?.shippingCost || 0);
  const isStripe = paymentConfig?.mode === 'stripe';

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await endpoints.orders.checkout({
        shippingAddress: form, shippingMethod, paymentMethod: isStripe ? 'card' : 'sandbox',
        paymentMethodId: isStripe ? stripeMethodId : undefined,
        sandboxAcknowledged: isStripe ? undefined : sandboxAcknowledged,
        couponCode: cart?.coupon?.code || undefined,
      });
      toast('Order placed successfully');
      navigate(`/order-confirmation/${data.order._id}`, { state: { order: data.order, payment: data.payment } });
      await new Promise((r) => setTimeout(r, 100));
      window.dispatchEvent(new Event('aurora:cart-refresh'));
    } catch (err) { toast(err.message, 'error'); }
    finally { setSubmitting(false); }
  };

  if (!user) return (
    <div className="container-app py-16 text-center">
      <FiLock className="mx-auto text-4xl text-navy-700" />
      <h1 className="mt-4 font-display text-2xl font-bold">Sign in to complete checkout</h1>
      <p className="mt-2 text-sm text-ink-500">Your order, addresses and history stay linked to your account.</p>
      <Link to="/login?redirect=/checkout" className="btn-primary mt-6">Sign in</Link>
    </div>
  );
  if (!cart?.items?.length) return <div className="container-app py-16 text-center"><h1 className="text-2xl font-bold">Your cart is empty</h1><Link to="/shop" className="btn-primary mt-4">Shop now</Link></div>;

  return (
    <div className="container-app py-8">
      <h1 className="mb-6 font-display text-3xl font-bold">Checkout</h1>
      <div className="grid gap-7 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submit} className="space-y-6">
          <section className="card p-5">
            <h2 className="font-display text-base font-bold">1. Contact & delivery address</h2>
            {addresses.length > 0 && (
              <div className="mt-4">
                <label className="label">Saved address</label>
                <select className="input" value={addressId} onChange={(e) => selectAddress(e.target.value)}>
                  {addresses.map((a) => <option key={a._id} value={a._id}>{a.label.toUpperCase()} · {a.line1}, {a.city}, {a.state}</option>)}
                  <option value="new">+ Use a new address</option>
                </select>
              </div>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[['fullName', 'Full name'], ['phone', 'Phone'], ['line1', 'Address line 1'], ['line2', 'Address line 2 (optional)'], ['city', 'City'], ['state', 'State / Province'], ['postalCode', 'Postal code'], ['country', 'Country']].map(([key, label]) => (
                <div key={key} className={key === 'line1' || key === 'line2' ? 'sm:col-span-2' : ''}>
                  <label className="label">{label}</label>
                  {key === 'country' ? (
                    <CountrySelect value={form.country} onChange={(val) => setForm({ ...form, country: val })} />
                  ) : (
                    <input required={!['line2', 'phone'].includes(key)} className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">2. Shipping method</h2>
            <div className="mt-4 space-y-2">
              {[
                ['standard', 'Standard', '5–7 business days', 6.99],
                ['express', 'Express', '2–3 business days', 14.99],
                ['overnight', 'Overnight', '1 business day', 29.99],
              ].map(([value, label, eta, price]) => (
                <label key={value} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 text-sm ${shippingMethod === value ? 'border-navy-700 bg-navy-50 dark:border-accent-500 dark:bg-navy-800' : 'border-ink-200 dark:border-navy-700'}`}>
                  <span className="flex items-center gap-3"><input type="radio" checked={shippingMethod === value} onChange={() => setShippingMethod(value)} /> <span><strong>{label}</strong> <span className="ml-2 text-xs text-ink-500">{eta}</span></span></span>
                  <span className="font-bold">{currency(price)}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">3. Payment</h2>
            {isStripe ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-ink-600">Live Stripe integration is configured. Provide a PaymentMethod ID from your Stripe client.</p>
                <input className="input" value={stripeMethodId} onChange={(e) => setStripeMethodId(e.target.value)} placeholder="pm_…" required />
                <p className="text-xs text-ink-400">Orders are only marked paid when Stripe returns status <code>succeeded</code>.</p>
              </div>
            ) : (
              <div className="mt-4">
                <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                  <FiAlertTriangle className="mt-0.5 shrink-0 text-lg" />
                  <div>
                    <p className="font-bold">Sandbox / demo payment mode</p>
                    <p className="mt-1 text-xs leading-relaxed">No card details are collected and no real payment is processed. The order is recorded with status <code>sandbox_authorized</code> and flagged as demo data. Real payment confirmation is never simulated without a provider response.</p>
                  </div>
                </div>
                <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" required checked={sandboxAcknowledged} onChange={(e) => setSandboxAcknowledged(e.target.checked)} />
                  I understand this is a sandbox order and no real charge will be made
                </label>
              </div>
            )}
          </section>

          <button type="submit" disabled={submitting} className="btn-accent w-full py-3.5 text-base">
            <FiLock size={17} /> {submitting ? 'Processing…' : isStripe ? `Pay ${currency(total)} via Stripe` : `Place sandbox order · ${currency(total)}`}
          </button>
        </form>

        <aside className="card h-fit p-5">
          <h2 className="font-display text-base font-bold">Order summary</h2>
          <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
            {cart.items.map((item) => (
              <div key={item._id} className="flex items-center gap-3">
                <img src={item.product.images?.[0]} alt="" className="h-12 w-12 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{item.product.name}</p><p className="text-[11px] text-ink-500">Qty {item.quantity} · {item.variant?.name || 'Standard'}</p></div>
                <span className="text-xs font-bold">{currency(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <dl className="mt-5 space-y-2 border-t border-ink-100 pt-4 text-sm dark:border-navy-800">
            <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{currency(cart.subtotal)}</dd></div>
            {cart.discountAmount > 0 && <div className="flex justify-between text-emerald-600"><dt>Coupon ({cart.coupon.code})</dt><dd>-{currency(cart.discountAmount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-500">Shipping</dt><dd>{shippingPrice === 0 ? 'Free' : currency(shippingPrice)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-500">Tax ({cart.taxRate}%)</dt><dd>{currency(cart.taxAmount)}</dd></div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-extrabold dark:border-navy-800"><dt>Total</dt><dd>{currency(total)}</dd></div>
          </dl>
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-ink-50 px-3 py-2 text-[11px] text-ink-500 dark:bg-navy-800"><FiTruck size={15} /> Free standard shipping on orders over $150</div>
        </aside>
      </div>
    </div>
  );
}
