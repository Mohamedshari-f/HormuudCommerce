import { Link } from 'react-router-dom';
import { FiShoppingBag, FiTrash2 } from 'react-icons/fi';
import { useCompare } from '../context/CompareContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { EmptyState, SectionHeader } from '../components/UI.jsx';
import { currency } from '../utils/format.js';

export default function Compare() {
  const { items, remove, clear } = useCompare();
  const { addItem } = useCart();
  const { toast } = useToast();

  const specs = [...new Set(items.flatMap((p) => (p.specifications || []).map((s) => s.key)))];
  const add = async (product) => {
    try { await addItem({ productId: product._id, quantity: 1 }); toast(`${product.name} added to cart`); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="container-app py-8">
      <SectionHeader title="Compare products" subtitle="Compare up to 4 products side by side on price, ratings and specifications." action={items.length ? { label: 'Clear comparison', to: '#' } : undefined} />
      {items.length > 0 && <button onClick={clear} className="btn-ghost mb-4 px-2 text-xs">Clear all</button>}
      {!items.length ? <EmptyState icon="⚖️" title="Nothing to compare yet" description="Use the compare icon on any product card to add it here." action={{ label: 'Browse products', to: '/shop' }} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink-100 dark:border-navy-800">
                <th className="w-40 p-4 text-xs font-bold uppercase text-ink-500">Attribute</th>
                {items.map((p) => (
                  <th key={p._id} className="min-w-[200px] p-4 align-top">
                    <div className="relative">
                      <button onClick={() => remove(p._id)} className="absolute right-0 top-0 rounded-lg p-1 text-ink-400 hover:text-rose-500" aria-label="Remove"><FiTrash2 size={15} /></button>
                      <Link to={`/product/${p.slug}`}><ProductImage src={p.images?.[0]} alt={p.name} className="h-32 w-full rounded-xl object-cover" /></Link>
                      <Link to={`/product/${p.slug}`} className="mt-2 block font-display text-sm font-bold hover:text-accent-600">{p.name}</Link>
                      <p className="mt-1 text-sm font-extrabold text-accent-600">{currency(p.price)}</p>
                      <button onClick={() => add(p)} className="btn-primary mt-2 w-full py-1.5 text-xs"><FiShoppingBag size={13} /> Add to cart</button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 dark:divide-navy-800">
              {[
                ['Brand', (p) => p.brand?.name || '—'],
                ['Category', (p) => p.category?.name || '—'],
                ['Rating', (p) => `${p.ratingAverage?.toFixed(1) || 'New'} (${p.reviewCount || 0})`],
                ['Stock', (p) => p.stock > 0 ? `${p.stock} available` : 'Out of stock'],
                ['Discount', (p) => p.discountPercent > 0 ? `${p.discountPercent}% off` : '—'],
                ...specs.map((key) => [key, (p) => p.specifications?.find((s) => s.key === key)?.value || '—']),
              ].map(([label, fn]) => (
                <tr key={label}>
                  <td className="p-4 text-xs font-bold uppercase tracking-wide text-ink-500">{label}</td>
                  {items.map((p) => <td key={p._id} className="p-4 text-ink-700 dark:text-ink-200">{fn(p)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
