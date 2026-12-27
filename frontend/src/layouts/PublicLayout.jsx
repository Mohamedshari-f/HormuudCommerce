import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiChevronDown, FiHeart, FiMenu, FiMoon, FiLayers, FiSearch, FiShoppingBag, FiSun, FiUser, FiX } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { endpoints } from '../services/endpoints.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useTracking } from '../hooks/useTracking.js';

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const { ids } = useWishlist();
  const { items: compareItems, clear: clearCompare } = useCompare();
  const { theme, toggle } = useTheme();
  const { toast } = useToast();
  const track = useTracking();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [newsletter, setNewsletter] = useState('');
  const [store, setStore] = useState(null);
  const searchRef = useRef(null);
  const debounced = useDebounce(query, 250);

  useEffect(() => {
    endpoints.settings.public().then(setStore).catch(() => {});
  }, []);

  useEffect(() => {
    if (debounced.length < 2) { setSuggestions(null); return; }
    endpoints.catalog.autocomplete(debounced)
      .then((d) => setSuggestions(d))
      .catch(() => setSuggestions(null));
  }, [debounced]);

  useEffect(() => {
    const close = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setSuggestions(null); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submitSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    track('click', null, { type: 'search', query: query.trim() });
    setSuggestions(null);
    navigate(`/shop?q=${encodeURIComponent(query.trim())}`);
  };

  const handleLogout = async () => { await logout(); setAccountOpen(false); toast('Signed out'); navigate('/'); };

  return (
    <div className="min-h-screen bg-ink-50 dark:bg-navy-950">
      <div className="bg-navy-900 px-4 py-1.5 text-center text-[11px] font-medium text-ink-100 dark:bg-navy-950">
        <span className="badge mr-2 bg-accent-500/20 text-accent-300">DEMO DATA</span>
        International online storefront · Personalized picks · Fast worldwide shipping
      </div>
      <header className="sticky top-0 z-40 border-b border-ink-200/80 bg-white/95 backdrop-blur dark:border-navy-800 dark:bg-navy-900/95">
        <div className="container-app flex h-16 items-center gap-4">
          <button onClick={() => setMenuOpen(!menuOpen)} className="btn-ghost p-2 lg:hidden" aria-label="Toggle menu">{menuOpen ? <FiX size={20} /> : <FiMenu size={20} />}</button>
          <Link to="/" className="flex shrink-0 items-center gap-2">
            {store?.logo ? (
              <img src={store.logo} alt={store.name || 'Logo'} className="h-9 w-9 rounded-xl object-contain" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-800 font-display text-lg font-extrabold text-white dark:bg-accent-500">
                {(store?.name || 'A')[0].toUpperCase()}
              </span>
            )}
            <span className="font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">
              {store?.name || 'Aurora'}<span className="text-accent-500">.</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {[['Home', '/'], ['Shop', '/shop'], ['Top Picks', '/shop?ai=true'], ['Deals', '/shop?sort=discount'], ['Compare', '/compare']].map(([label, to]) => (
              <NavLink key={label} to={to} end={to === '/'} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-navy-50 text-navy-800 dark:bg-navy-800 dark:text-accent-300' : 'text-ink-600 hover:text-navy-800 dark:text-ink-300 dark:hover:text-white'}`}>{label}</NavLink>
            ))}
          </nav>
          <form onSubmit={submitSearch} ref={searchRef} className="relative ml-auto flex-1 max-w-md">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products, brands, categories…" aria-label="Search products"
              className="input w-full rounded-full py-2 pl-9 pr-4 text-sm" />
            {suggestions && (suggestions.products?.length > 0 || suggestions.categories?.length > 0) && (
              <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lift dark:border-navy-700 dark:bg-navy-900">
                {suggestions.categories?.map((c) => (
                  <Link key={c.slug} to={`/shop?category=${c.slug}`} onClick={() => setSuggestions(null)} className="flex items-center justify-between px-4 py-2 text-sm hover:bg-ink-50 dark:hover:bg-navy-800">
                    <span className="font-medium">Category: {c.name}</span><span className="text-xs text-ink-400">Browse →</span>
                  </Link>
                ))}
                {suggestions.products?.map((p) => (
                  <Link key={p._id} to={`/product/${p.slug}`} onClick={() => setSuggestions(null)} className="flex items-center gap-3 px-4 py-2 hover:bg-ink-50 dark:hover:bg-navy-800">
                    <img src={p.images?.[0]} alt="" className="h-9 w-9 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                    <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                    <span className="text-xs font-semibold text-navy-700 dark:text-accent-400">${p.price}</span>
                  </Link>
                ))}
                <button type="submit" className="w-full border-t border-ink-100 px-4 py-2 text-left text-xs font-semibold text-navy-600 dark:border-navy-800 dark:text-accent-400">See all results for “{query}” →</button>
              </div>
            )}
          </form>
          <div className="flex items-center gap-1">
            <button onClick={toggle} className="btn-ghost p-2.5" aria-label="Toggle dark mode">{theme === 'dark' ? <FiSun size={18} /> : <FiMoon size={18} />}</button>
            <Link to="/compare" className="btn-ghost relative p-2.5" aria-label="Compare"><FiLayers size={18} />{compareItems.length > 0 && <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent-500 text-[10px] font-bold text-white">{compareItems.length}</span>}</Link>
            <Link to="/account/wishlist" className="btn-ghost relative p-2.5" aria-label="Wishlist"><FiHeart size={18} />{ids.size > 0 && <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">{ids.size}</span>}</Link>
            <Link to="/cart" className="btn-ghost relative p-2.5" aria-label="Cart"><FiShoppingBag size={18} />{count > 0 && <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-navy-800 text-[10px] font-bold text-white dark:bg-accent-500">{count}</span>}</Link>
            <div className="relative">
              <button onClick={() => setAccountOpen(!accountOpen)} className="btn-ghost flex items-center gap-1.5 px-2.5" aria-label="Account">
                <FiUser size={18} /><span className="hidden max-w-24 truncate text-xs font-semibold xl:inline">{user?.name?.split(' ')[0] || 'Account'}</span><FiChevronDown size={13} />
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-xl border border-ink-200 bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900">
                  {user ? (
                    <>
                      <div className="border-b border-ink-100 px-3 py-2 dark:border-navy-800">
                        <p className="truncate text-sm font-semibold">{user.name}</p>
                        <p className="truncate text-xs text-ink-500">{user.email}</p>
                      </div>
                      <Link to={user.role === 'admin' ? '/admin' : '/account'} onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-ink-50 dark:hover:bg-navy-800">{user.role === 'admin' ? 'Admin console' : 'My dashboard'}</Link>
                      <Link to="/account/orders" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-ink-50 dark:hover:bg-navy-800">My orders</Link>
                      <button onClick={handleLogout} className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20">Sign out</button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-ink-50 dark:hover:bg-navy-800">Sign in</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-ink-50 dark:hover:bg-navy-800">Create account</Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        {menuOpen && (
          <nav className="border-t border-ink-200 bg-white px-4 py-3 dark:border-navy-800 dark:bg-navy-900 lg:hidden">
            {[['Home', '/'], ['Shop', '/shop'], ['Top Picks', '/shop?ai=true'], ['Deals', '/shop?sort=discount'], ['Compare', '/compare'], ['Wishlist', '/account/wishlist'], ['Account', '/account']].map(([label, to]) => (
              <Link key={label} to={to} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-ink-50 dark:hover:bg-navy-800">{label}</Link>
            ))}
          </nav>
        )}
      </header>

      {compareItems.length > 0 && (
        <div className="sticky top-16 z-30 border-b border-accent-200 bg-accent-50/95 px-4 py-2 backdrop-blur dark:border-accent-900/50 dark:bg-navy-900/95">
          <div className="container-app flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2"><FiLayers className="text-accent-600" /><span className="font-semibold">Comparing {compareItems.length}/4:</span> {compareItems.map((p) => <span key={p._id} className="badge bg-white text-ink-700 dark:bg-navy-800 dark:text-ink-200">{p.name.slice(0, 24)}…</span>)}</div>
            <div className="flex gap-2"><Link to="/compare" className="btn-primary py-1 text-xs">Compare now</Link><button onClick={clearCompare} className="btn-ghost py-1 text-xs">Clear</button></div>
          </div>
        </div>
      )}

      <main className="min-h-[70vh]"><Outlet /></main>

      <footer className="mt-16 border-t border-ink-200 bg-navy-900 text-ink-300 dark:border-navy-800 dark:bg-navy-950">
        <div className="container-app grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 text-white"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-500 font-display text-lg font-extrabold">A</span><span className="font-display text-lg font-extrabold">Aurora<span className="text-accent-400">.</span></span></div>
            <p className="mt-4 text-sm leading-relaxed">A modern international online store offering curated products, fast worldwide shipping, and personalized recommendations.</p>
            <p className="mt-4 inline-flex rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-accent-300">DEMO ENVIRONMENT · SANDBOX PAYMENTS</p>
          </div>
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-white">Shop</h4>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link to="/shop" className="hover:text-accent-400">All products</Link></li>
              <li><Link to="/shop?category=audio-headphones" className="hover:text-accent-400">Audio & Headphones</Link></li>
              <li><Link to="/shop?category=wearable-tech" className="hover:text-accent-400">Wearable Tech</Link></li>
              <li><Link to="/shop?category=smart-home" className="hover:text-accent-400">Smart Home</Link></li>
              <li><Link to="/shop?ai=true" className="hover:text-accent-400">Personalized Picks</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-white">Account</h4>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link to="/account" className="hover:text-accent-400">Dashboard</Link></li>
              <li><Link to="/account/orders" className="hover:text-accent-400">Orders & Tracking</Link></li>
              <li><Link to="/account/wishlist" className="hover:text-accent-400">Wishlist</Link></li>
              <li><Link to="/account/recommendations" className="hover:text-accent-400">Recommendation history</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-white">Newsletter</h4>
            <p className="mt-4 text-sm">Product updates and research notes. No spam, demo subscribe only.</p>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try { await endpoints.marketing.newsletter(newsletter); setNewsletter(''); toast('Subscribed to newsletter'); }
              catch (err) { toast(err.message, 'error'); }
            }} className="mt-4 flex gap-2">
              <input type="email" required value={newsletter} onChange={(e) => setNewsletter(e.target.value)} placeholder="you@example.com" className="input flex-1 bg-white/10 text-white placeholder:text-ink-400" />
              <button className="btn-accent px-3">Join</button>
            </form>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-ink-400">
          © {new Date().getFullYear()} Aurora Commerce · Master's Research Project · Seeded demonstration catalog & interactions · Sandbox checkout performs no real charge
        </div>
      </footer>
    </div>
  );
}
