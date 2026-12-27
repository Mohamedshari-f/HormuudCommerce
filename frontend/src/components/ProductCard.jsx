import { Link } from 'react-router-dom';
import { FiHeart, FiLayers, FiShoppingBag, FiStar } from 'react-icons/fi';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTracking } from '../hooks/useTracking.js';
import { currency } from '../utils/format.js';
import ProductImage from './ProductImage.jsx';

export default function ProductCard({ product, score, method, compact = false }) {
  const { addItem, busy } = useCart();
  const { has, toggle } = useWishlist();
  const { has: inCompare, toggle: toggleCompare } = useCompare();
  const { toast } = useToast();
  const { user } = useAuth();
  const track = useTracking();
  const wished = has(product._id);

  const handleAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await addItem({ productId: product._id, quantity: 1 });
      toast(`${product.name} added to cart`);
      track('add_to_cart', product._id);
    } catch (err) { toast(err.message, 'error'); }
  };
  const handleWish = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { toast('Sign in to save items to your wishlist', 'info'); return; }
    try {
      const r = await toggle(product._id);
      toast(r.added ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className={`group card relative flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lift ${compact ? 'max-w-xs' : ''}`}>
      <Link to={`/product/${product.slug || product._id}`} className="relative block aspect-[4/3] overflow-hidden" onClick={() => track('click', product._id, { context: method || 'catalog' })}>
        <ProductImage src={product.images?.[0]} alt={product.name} className="h-full w-full" />
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.discountPercent > 0 && <span className="badge bg-accent-500 text-white">-{product.discountPercent}%</span>}
          {product.isNewArrival && <span className="badge bg-navy-800 text-white dark:bg-accent-600">New</span>}
          {score !== undefined && <span className="badge bg-white/90 text-navy-800 backdrop-blur dark:bg-navy-900/90 dark:text-accent-300">Match {(Number(score) * 100).toFixed(0)}%</span>}
        </div>
        {product.stock === 0 && <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-navy-950/60"><span className="badge bg-ink-900 text-white">Out of stock</span></div>}
      </Link>
      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <button onClick={handleWish} aria-label="Toggle wishlist" className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-110 dark:bg-navy-900/95 ${wished ? 'text-rose-500' : 'text-ink-600 dark:text-ink-300'}`}>
          <FiHeart size={16} fill={wished ? 'currentColor' : 'none'} />
        </button>
        <button onClick={(e) => { e.preventDefault(); toggleCompare(product); }} aria-label="Compare product" className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-110 dark:bg-navy-900/95 ${inCompare(product._id) ? 'text-accent-500' : 'text-ink-600 dark:text-ink-300'}`}>
          <FiLayers size={16} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
          <span className="truncate">{product.brand?.name || 'Brand'}</span>
          <span className="flex items-center gap-0.5 text-amber-500"><FiStar size={12} fill="currentColor" /> {product.ratingAverage?.toFixed(1) || 'New'} <span className="text-ink-400">({product.reviewCount || 0})</span></span>
        </div>
        <Link to={`/product/${product.slug || product._id}`} className="line-clamp-2 font-display text-sm font-semibold text-ink-900 hover:text-navy-600 dark:text-white dark:hover:text-accent-400">
          {product.name}
        </Link>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-bold text-navy-900 dark:text-white">{currency(product.price)}</span>
          {product.compareAtPrice > product.price && <span className="text-xs text-ink-400 line-through">{currency(product.compareAtPrice)}</span>}
        </div>
        {method && <p className="mt-1 truncate text-[11px] text-ink-400" title={method}>Picked for you</p>}
        <div className="mt-auto flex items-center gap-2 pt-3">
          <button onClick={handleAdd} disabled={busy || product.stock === 0} className="btn-primary flex-1 py-2 text-xs">
            <FiShoppingBag size={14} /> {product.stock === 0 ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </div>
    </div>
  );
}
