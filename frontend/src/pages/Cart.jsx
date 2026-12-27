import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiMinus, FiPlus, FiShoppingBag, FiTag, FiTrash2 } from 'react-icons/fi';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { endpoints } from '../services/endpoints.js';
import ProductImage from '../components/ProductImage.jsx';
import { EmptyState } from '../components/UI.jsx';
import { currency } from '../utils/format.js';

export default function Cart() {
  const { cart, busy, updateItem, removeItem, applyCoupon, removeCoupon, refresh } = useCart();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const items = cart?.items || [];

  const handleCoupon = async (e) => {
    e.preventDefault();
    try { const d = await applyCoupon(code.trim()); toast(`Coupon applied: -${currency(d.appliedDiscount)}`); setCode(''); }
    catch (err) { toast(err.message, 'error'); }
  };

  if (!cart) return <div className="container-app py-12"><div className="skeleton h-64 w-full" /></div>;
  if (!items.length) return (
    <div className="container-app py-12">
      <h1 className="mb-6 font-display text-3xl font-bold">Shopping cart</h1>
      <EmptyState icon="🛒" title="Your cart is empty" description="Explore the catalog and let the hybrid recommendation engine surface products tailored to your tastes." action={{ label: 'Continue shopping', to: '/shop' }} />
    </div>
  );

  return (
    <div className="container-app py-8">
      <h1 className="mb-6 font-display text-3xl font-bold text-navy-900 dark:text-white">Shopping cart <span className="text-base font-medium text-ink-500">({items.length} items)</span></h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="card divide-y divide-ink-100 overflow-hidden dark:divide-navy-800">
          {items.map((item) => (
            <div key={item._id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
              <Link to={`/product/${item.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl"><ProductImage src={item.product.images?.[0]} alt={item.product.name} className="h-full w-full" /></Link>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${item.product.slug}`} className="font-display text-sm font-bold hover:text-accent-600">{item.product.name}</Link>
                <p className="mt-0.5 text-xs text-ink-500">{item.variant?.name || item.product.sku}</p>
                <p className="mt-1 text-sm font-bold text-navy-900 dark:text-white">{currency(item.unitPrice)}</p>
              </div>
              <div className="flex items-center rounded-lg border border-ink-300 dark:border-navy-700">
                <button disabled={busy} onClick={() => updateItem(item._id, item.quantity - 1).catch((e) => toast(e.message, 'error'))} className="p-2 hover:bg-ink-50 dark:hover:bg-navy-800" aria-label="Decrease"><FiMinus size={13} /></button>
                <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                <button disabled={busy || item.quantity >= item.availableStock} onClick={() => updateItem(item._id, item.quantity + 1).catch((e) => toast(e.message, 'error'))} className="p-2 hover:bg-ink-50 dark:hover:bg-navy-800" aria-label="Increase"><FiPlus size={13} /></button>
              </div>
              <p className="w-20 text-right font-bold">{currency(item.lineTotal)}</p>
              <button onClick={() => removeItem(item._id).then(() => toast('Item removed'))} className="p-2 text-ink-400 hover:text-rose-500" aria-label="Remove"><FiTrash2 size={17} /></button>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Order summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd className="font-semibold">{currency(cart.subtotal)}</dd></div>
              {cart.discountAmount > 0 && <div className="flex justify-between text-emerald-600"><dt>Coupon ({cart.coupon?.code})</dt><dd>-{currency(cart.discountAmount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink-500">Shipping estimate</dt><dd className="font-semibold">{cart.shippingCost === 0 ? 'Free' : currency(cart.shippingCost)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">Tax ({cart.taxRate}%)</dt><dd className="font-semibold">{currency(cart.taxAmount)}</dd></div>
              <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-extrabold dark:border-navy-800"><dt>Total</dt><dd>{currency(cart.total)}</dd></div>
            </dl>
            <Link to="/checkout" className="btn-primary mt-5 w-full py-3">Proceed to checkout <FiArrowRight size={16} /></Link>
            <Link to="/shop" className="btn-ghost mt-2 w-full">Continue shopping</Link>
          </div>
          <div className="card p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold"><FiTag size={16} className="text-accent-500" /> Discount coupon</h3>
            {cart.coupon ? (
              <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                <span>{cart.coupon.code} applied</span><button onClick={() => removeCoupon().then(() => toast('Coupon removed'))} className="underline">Remove</button>
              </div>
            ) : (
              <form onSubmit={handleCoupon} className="mt-3 flex gap-2">
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. AURORA10" className="input flex-1 text-sm" />
                <button className="btn-outline px-3">Apply</button>
              </form>
            )}
            <p className="mt-2 text-[11px] text-ink-400">Demo coupons: AURORA10, WELCOME25, FITNESS15</p>
          </div>
        </div>
      </div>
    </div>
  );
}
