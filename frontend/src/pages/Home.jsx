import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiArrowRight, FiCpu, FiHeart, FiShield, FiZap, FiStar, FiTruck } from 'react-icons/fi';
import { endpoints } from '../services/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTracking } from '../hooks/useTracking.js';
import ProductGrid from '../components/ProductGrid.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { SectionHeader } from '../components/UI.jsx';

const CATEGORY_ICONS = { headphones: '🎧', watch: '⌚', home: '🏠', laptop: '💻', sofa: '🛋️', activity: '🏃' };

export default function Home() {
  const { user } = useAuth();
  const track = useTracking();
  const [data, setData] = useState(null);
  const [ai, setAi] = useState(null);
  const [recent, setRecent] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      endpoints.catalog.home(),
      endpoints.recommendations.personalized({ limit: 8, context: 'homepage' }),
      endpoints.interactions.recentlyViewed(),
    ]).then(([home, rec, viewed]) => {
      setData(home);
      setAi(rec);
      setRecent(viewed || []);
      setLoading(false);
    }).catch(() => setLoading(false));

    // Fetch a few real approved reviews from the first catalog product for demo testimonials
    endpoints.catalog.list({ limit: 4 }).then(({ items }) => {
      if (items?.length) return endpoints.reviews.product(items[0]._id);
    }).then((rev) => { if (rev?.items?.length) setTestimonials(rev.items.slice(0, 3)); }).catch(() => {});
  }, [user?._id]);

  const hero = data?.banners?.find((b) => b.position === 'hero');
  const promos = data?.banners?.filter((b) => b.position === 'promo') || [];

  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 opacity-25">
          {hero?.image && <img src={hero.image} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-900/85 to-navy-800/40" />
        </div>
        <div className="container-app relative grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}>
            <span className="badge mb-5 bg-accent-500/20 text-accent-300"><FiZap size={13} /> AI-POWERED PERSONALIZATION</span>
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              {hero?.title || 'Intelligence meets everyday living'}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-300">{hero?.subtitle || 'Discover products curated by a hybrid machine learning engine that learns from real interactions.'}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop?ai=true" className="btn-accent px-6 py-3"><FiCpu size={17} /> Explore AI picks</Link>
              <Link to="/shop" className="btn border border-white/25 bg-white/10 px-6 py-3 text-white hover:bg-white/20"><FiArrowRight size={17} /> Browse catalog</Link>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs">
              <div><p className="font-display text-xl font-bold text-white">42</p><p className="text-ink-400">Curated products</p></div>
              <div><p className="font-display text-xl font-bold text-white">3</p><p className="text-ink-400">Fast shipping options</p></div>
              <div><p className="font-display text-xl font-bold text-white">100%</p><p className="text-ink-400">Interaction-driven</p></div>
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .6, delay: .1 }} className="hidden lg:block">
            <div className="grid grid-cols-2 gap-4">
              {(data?.featured || []).slice(0, 4).map((p, i) => (
                <div key={p._id} className={`overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur ${i % 2 ? 'translate-y-6' : ''}`}>
                  <img src={p.images?.[0]} alt={p.name} className="h-40 w-full object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  <div className="p-3"><p className="truncate text-xs font-semibold">{p.name}</p><p className="mt-1 text-sm font-bold text-accent-300">${p.price}</p></div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <div className="container-app">
        <div className="grid gap-4 py-8 sm:grid-cols-3">
          {[['Fast worldwide shipping', 'Reliable global delivery', FiTruck], ['Secure checkout', 'Protected transactions', FiShield], ['Curated for you', 'Personalized picks', FiCpu]].map(([title, sub, Icon]) => (
            <div key={title} className="card flex items-center gap-3 px-4 py-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-accent-400"><Icon size={20} /></div>
              <div><p className="text-sm font-bold text-navy-900 dark:text-white">{title}</p><p className="text-xs text-ink-500">{sub}</p></div>
            </div>
          ))}
        </div>

        <section className="py-8">
          <SectionHeader title="Shop by category" subtitle="Explore thoughtfully curated collections across six departments." />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {(data?.categories || []).map((c) => (
              <Link key={c._id} to={`/shop?category=${c.slug}`} className="card group overflow-hidden text-center transition hover:-translate-y-1 hover:shadow-lift">
                <div className="aspect-[4/3] overflow-hidden bg-ink-100 dark:bg-navy-800">
                  <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                </div>
                <div className="p-3"><span className="mr-1">{CATEGORY_ICONS[c.icon] || '✦'}</span><p className="text-xs font-bold text-navy-900 dark:text-white">{c.name}</p></div>
              </Link>
            ))}
          </div>
        </section>

        <section className="py-8">
          <div className="card overflow-hidden border-accent-200 bg-gradient-to-r from-accent-50 via-white to-navy-50 p-6 dark:border-accent-900/40 dark:from-navy-900 dark:via-navy-900 dark:to-navy-800">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-500 text-white"><FiCpu size={24} /></div>
                <div>
                  <span className="badge bg-navy-800 text-white dark:bg-accent-500">RECOMMENDED FOR YOU</span>
                  <h2 className="mt-2 font-display text-xl font-bold text-navy-900 dark:text-white">
                    {ai?.coldStart ? 'Personalized picks start here' : 'Picked just for you'}
                  </h2>
                  <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">Curated products selected based on your style and browsing activity.</p>
                </div>
              </div>
              <Link to="/shop?ai=true" className="btn-primary">See all picks <FiArrowRight size={15} /></Link>
            </div>
            <div className="mt-6">
              <ProductGrid products={ai?.items || []} loading={loading} showScores />
            </div>
          </div>
        </section>

        {promos.length > 0 && (
          <section className="grid gap-4 py-4 md:grid-cols-2">
            {promos.map((b) => (
              <Link key={b._id} to={b.link} className="card group relative flex min-h-[190px] items-end overflow-hidden p-6 text-white">
                <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                <div className={`absolute inset-0 ${b.theme === 'warm' ? 'bg-gradient-to-r from-navy-900/90 via-navy-800/70 to-transparent' : 'bg-gradient-to-r from-navy-950/90 via-navy-900/70 to-transparent'}`} />
                <div className="relative">
                  <span className="badge mb-2 bg-accent-500/90 text-white">FEATURED OFFER</span>
                  <h3 className="font-display text-xl font-bold">{b.title}</h3>
                  <p className="mt-1 max-w-sm text-xs text-ink-200">{b.subtitle}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-accent-300">{b.ctaText} →</span>
                </div>
              </Link>
            ))}
          </section>
        )}

        {[
          ['Featured products', 'Hand-selected highlights from our demo catalog', data?.featured, '/shop?featured=true'],
          ['Trending now', 'Ranked by recent interaction velocity', data?.trending, '/shop?sort=popular'],
          ['New arrivals', 'Freshly added products with content-based similarity', data?.newArrivals, '/shop?newArrival=true'],
          ['Best sellers', 'Most purchased across the demonstration dataset', data?.bestSellers, '/shop?sort=popular'],
          ['Special offers', 'Discounted items from the seeded catalog', data?.specialOffers, '/shop?sort=discount'],
        ].map(([title, subtitle, items, to]) => (
          <section key={title} className="py-8">
            <SectionHeader title={title} subtitle={subtitle} action={{ label: 'View all', to }} />
            <ProductGrid products={items || []} loading={loading} />
          </section>
        ))}

        {recent.length > 0 && (
          <section className="py-8">
            <SectionHeader title="Recently viewed" subtitle="Based on your tracked product views in this browser." />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{recent.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          </section>
        )}

        {testimonials.length > 0 && (
          <section className="py-8">
            <SectionHeader badge="SEEDED DEMO REVIEWS" title="What shoppers say" subtitle="Actual approved reviews from the seeded demonstration dataset." />
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((r) => (
                <div key={r._id} className="card p-5">
                  <div className="flex items-center gap-0.5 text-amber-500">{Array.from({ length: r.rating }).map((_, i) => <FiStar key={i} size={14} fill="currentColor" />)}</div>
                  <h4 className="mt-3 font-display text-sm font-bold text-navy-900 dark:text-white">{r.title}</h4>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-600 dark:text-ink-300">{r.comment}</p>
                  <p className="mt-4 flex items-center justify-between text-xs font-semibold text-ink-500"><span>{r.user?.name || 'Demo shopper'}</span>{r.verifiedPurchase && <span className="text-emerald-600">Verified purchase</span>}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="fixed bottom-5 left-5 hidden rounded-full bg-navy-800 p-3 text-white shadow-lift hover:bg-accent-500 lg:block" aria-label="Scroll to top">↑</button>
    </div>
  );
}
