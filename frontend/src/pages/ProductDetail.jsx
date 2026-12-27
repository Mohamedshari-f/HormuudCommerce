import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiCheck, FiChevronRight, FiCpu, FiHeart, FiMinus, FiPlus, FiLayers, FiShield, FiShoppingBag, FiStar, FiTruck, FiZoomIn } from 'react-icons/fi';
import { endpoints } from '../services/endpoints.js';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTracking } from '../hooks/useTracking.js';
import ProductImage from '../components/ProductImage.jsx';
import ProductGrid from '../components/ProductGrid.jsx';
import { Modal, SectionHeader, StatusBadge } from '../components/UI.jsx';
import { currency, formatDate } from '../utils/format.js';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addItem, busy } = useCart();
  const { has, toggle } = useWishlist();
  const { has: inCompare, toggle: toggleCompare } = useCompare();
  const { toast } = useToast();
  const track = useTracking();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [variant, setVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [similar, setSimilar] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setData(null);
    endpoints.catalog.get(id).then((res) => {
      setData(res);
      setActiveImage(0);
      setVariant(res.product.variants?.[0] || null);
      track('view', res.product._id, { source: 'product-page' });
      return endpoints.recommendations.similar(res.product._id, 6).catch(() => ({ items: [] }));
    }).then((s) => setSimilar(s.items || [])).catch((err) => toast(err.message, 'error')).finally(() => setLoading(false));
  }, [id]);

  const product = data?.product;
  const available = variant ? variant.stock : product?.stock || 0;
  const price = (product?.price || 0) + (variant?.priceDelta || 0);

  const handleAdd = async (buyNow = false) => {
    try {
      await addItem({ productId: product._id, variantId: variant?._id || null, quantity: qty });
      track('add_to_cart', product._id, { value: qty });
      toast(`${product.name} added to cart`);
      if (buyNow) navigate('/checkout');
    } catch (err) { toast(err.message, 'error'); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await endpoints.reviews.create({ productId: product._id, ...reviewForm });
      toast('Review published — thank you!');
      setReviewForm({ rating: 5, title: '', comment: '' });
      const refreshed = await endpoints.catalog.get(id);
      setData((prev) => ({ ...prev, reviews: refreshed.reviews }));
      track('rating', product._id, { rating: reviewForm.rating });
    } catch (err) { toast(err.message, 'error'); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div className="container-app py-10"><div className="skeleton h-96 w-full" /></div>;
  if (!product) return <div className="container-app py-20 text-center"><h2 className="text-2xl font-bold">Product not found</h2><Link to="/shop" className="btn-primary mt-4">Back to shop</Link></div>;

  return (
    <div className="container-app py-8">
      <nav className="mb-6 flex items-center gap-1.5 text-xs text-ink-500"><Link to="/" className="hover:text-accent-600">Home</Link><FiChevronRight size={12} /><Link to="/shop" className="hover:text-accent-600">Shop</Link><FiChevronRight size={12} /><Link to={`/shop?category=${product.category?.slug}`} className="hover:text-accent-600">{product.category?.name}</Link><FiChevronRight size={12} /><span className="truncate font-medium text-ink-800 dark:text-ink-200">{product.name}</span></nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="group relative aspect-square overflow-hidden rounded-2xl border border-ink-200 bg-white dark:border-navy-800 dark:bg-navy-900">
            <ProductImage src={product.images?.[activeImage]} alt={product.name} className="h-full w-full cursor-zoom-in" onClick={() => setZoom(true)} />
            <button onClick={() => setZoom(true)} className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-navy-800 shadow dark:bg-navy-900/90 dark:text-white"><FiZoomIn size={14} /> Zoom</button>
            {product.discountPercent > 0 && <span className="badge absolute left-4 top-4 bg-accent-500 px-3 py-1 text-sm text-white">-{product.discountPercent}% OFF</span>}
          </div>
          {product.images?.length > 1 && (
            <div className="mt-3 flex gap-3">
              {product.images.map((src, i) => (
                <button key={i} onClick={() => setActiveImage(i)} className={`h-20 w-20 overflow-hidden rounded-xl border-2 transition ${activeImage === i ? 'border-accent-500' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  <img src={src} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-accent-600">{product.brand?.name}</span>
            <div className="flex gap-2">
              <button onClick={async () => { if (!user) { toast('Sign in to use wishlist', 'info'); return; } const r = await toggle(product._id); toast(r.added ? 'Saved to wishlist' : 'Removed'); }} className={`btn-outline p-2.5 ${has(product._id) ? 'text-rose-500' : ''}`} aria-label="Wishlist"><FiHeart size={18} fill={has(product._id) ? 'currentColor' : 'none'} /></button>
              <button onClick={() => toggleCompare(product)} className={`btn-outline p-2.5 ${inCompare(product._id) ? 'text-accent-500' : ''}`} aria-label="Compare"><FiLayers size={18} /></button>
            </div>
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-1 font-semibold text-amber-500"><FiStar size={16} fill="currentColor" /> {product.ratingAverage?.toFixed(1) || 'New'}</span>
            <span className="text-ink-500">({product.reviewCount || 0} reviews)</span>
            <span className="text-ink-300">|</span>
            <span className="text-ink-500">SKU: {product.sku}</span>
          </div>
          <div className="mt-5 flex items-baseline gap-3">
            <span className="font-display text-4xl font-extrabold text-navy-900 dark:text-white">{currency(price)}</span>
            {product.compareAtPrice > price && <><span className="text-lg text-ink-400 line-through">{currency(product.compareAtPrice)}</span><span className="badge bg-accent-100 text-accent-700">Save {currency(product.compareAtPrice - price)}</span></>}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{product.description}</p>
          <div className="mt-4"><span className={`badge ${available > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{available > 0 ? `In stock · ${available} available` : 'Out of stock'}</span>{available > 0 && available <= product.lowStockThreshold && <span className="badge ml-2 bg-amber-100 text-amber-700">Low stock</span>}</div>

          {product.variants?.length > 0 && (
            <div className="mt-6">
              <p className="label">Variant</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button key={v._id} disabled={v.stock === 0} onClick={() => { setVariant(v); setQty(1); }} className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${variant?._id === v._id ? 'border-navy-800 bg-navy-800 text-white dark:border-accent-500 dark:bg-accent-500' : 'border-ink-300 hover:border-navy-500 dark:border-navy-700'} disabled:opacity-40`}>{v.name}{v.priceDelta ? ` (${v.priceDelta > 0 ? '+' : ''}${currency(v.priceDelta)})` : ''}</button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border border-ink-300 dark:border-navy-700">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-3 hover:bg-ink-50 dark:hover:bg-navy-800" aria-label="Decrease"><FiMinus size={15} /></button>
              <span className="w-10 text-center text-sm font-bold">{qty}</span>
              <button onClick={() => setQty(Math.min(available || 1, qty + 1))} className="p-3 hover:bg-ink-50 dark:hover:bg-navy-800" aria-label="Increase"><FiPlus size={15} /></button>
            </div>
            <button disabled={busy || available === 0} onClick={() => handleAdd(false)} className="btn-primary flex-1 py-3"><FiShoppingBag size={17} /> Add to cart</button>
            <button disabled={busy || available === 0} onClick={() => handleAdd(true)} className="btn-accent flex-1 py-3">Buy now</button>
          </div>

          <div className="mt-6 grid gap-3 rounded-2xl border border-ink-200 bg-white p-4 text-xs dark:border-navy-800 dark:bg-navy-900 sm:grid-cols-3">
            <div className="flex items-center gap-2"><FiTruck className="text-accent-500" size={18} /><span>Free shipping over $150</span></div>
            <div className="flex items-center gap-2"><FiShield className="text-accent-500" size={18} /><span>Secure demo checkout</span></div>
            <div className="flex items-center gap-2"><FiCheck className="text-accent-500" size={18} /><span>Verified demo catalog</span></div>
          </div>

          {product.specifications?.length > 0 && (
            <div className="mt-6">
              <h3 className="label">Specifications</h3>
              <dl className="divide-y divide-ink-100 rounded-xl border border-ink-200 bg-white text-sm dark:divide-navy-800 dark:border-navy-800 dark:bg-navy-900">
                {product.specifications.map((s, i) => <div key={i} className="flex justify-between gap-4 px-4 py-2.5"><dt className="text-ink-500">{s.key}</dt><dd className="font-semibold text-ink-800 dark:text-ink-100">{s.value}</dd></div>)}
              </dl>
            </div>
          )}
        </div>
      </div>

      {data?.frequentlyBoughtTogether?.length > 0 && (
        <section className="mt-12">
          <SectionHeader title="Frequently bought together" subtitle="Computed from order co-occurrence in the interaction dataset." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{data.frequentlyBoughtTogether.map(({ product: p, frequency }) => <ProductCard key={p._id} product={p} method={`Bought together · ${frequency} orders`} />)}</div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="mt-12">
          <SectionHeader badge="SIMILAR ITEMS" title="Similar products you may like" subtitle="Handpicked items matching this product." />
          <ProductGrid products={similar} showScores />
        </section>
      )}

      {data?.related?.length > 0 && (
        <section className="mt-12">
          <SectionHeader title="Related in this category" />
          <ProductGrid products={data.related} />
        </section>
      )}

      <section className="mt-12 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <SectionHeader title={`Customer reviews (${data?.reviews?.items?.length || 0})`} subtitle="Approved reviews from the demonstration dataset." />
          <div className="space-y-4">
            {(data?.reviews?.items || []).map((r) => (
              <div key={r._id} className="card p-5">
                <div className="flex items-center justify-between"><div className="flex items-center gap-0.5 text-amber-500">{Array.from({ length: r.rating }).map((_, i) => <FiStar key={i} size={14} fill="currentColor" />)}</div><span className="text-xs text-ink-400">{formatDate(r.createdAt)}</span></div>
                <h4 className="mt-2 font-display text-sm font-bold">{r.title}</h4>
                <p className="mt-1.5 text-sm text-ink-600 dark:text-ink-300">{r.comment}</p>
                <p className="mt-3 text-xs font-semibold text-ink-500">{r.user?.name}{r.verifiedPurchase && <span className="ml-2 text-emerald-600">✓ Verified purchase</span>}</p>
              </div>
            ))}
            {!data?.reviews?.items?.length && <p className="text-sm text-ink-500">No approved reviews yet.</p>}
          </div>
        </div>
        <div className="card h-fit p-5">
          <h3 className="font-display text-base font-bold">Write a review</h3>
          <p className="mt-1 text-xs text-ink-500">Sign in to share your experience. Ratings feed the ML engine.</p>
          {!user ? <Link to="/login" className="btn-outline mt-4 w-full">Sign in to review</Link> : (
            <form onSubmit={submitReview} className="mt-4 space-y-3">
              <div><label className="label">Rating</label><select className="input" value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></div>
              <div><label className="label">Title</label><input required minLength={3} className="input" value={reviewForm.title} onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })} placeholder="Summarize your experience" /></div>
              <div><label className="label">Review</label><textarea required minLength={10} rows={4} className="input" value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} placeholder="What did you like or dislike?" /></div>
              <button disabled={submitting} className="btn-primary w-full">{submitting ? 'Publishing…' : 'Publish review'}</button>
            </form>
          )}
        </div>
      </section>

      <Modal open={zoom} onClose={() => setZoom(false)} title={product.name} wide>
        <img src={product.images?.[activeImage]} alt={product.name} className="max-h-[70vh] w-full rounded-xl object-contain" />
      </Modal>
    </div>
  );
}
