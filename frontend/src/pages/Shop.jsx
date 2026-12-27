import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiCpu, FiFilter, FiSearch, FiSliders, FiZap, FiX } from 'react-icons/fi';
import { endpoints } from '../services/endpoints.js';
import ProductGrid from '../components/ProductGrid.jsx';
import { EmptyState, Pagination, SectionHeader } from '../components/UI.jsx';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [facets, setFacets] = useState(null);
  const [result, setResult] = useState({ items: [], pagination: { total: 0, page: 1, totalPages: 1 } });
  const [aiItems, setAiItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [brandQuery, setBrandQuery] = useState('');
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const brand = params.get('brand') || '';
  const sort = params.get('sort') || 'popular';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const minRating = params.get('minRating') || '';
  const inStock = params.get('inStock') === 'true';
  const featured = params.get('featured') === 'true';
  const newArrival = params.get('newArrival') === 'true';
  const aiMode = params.get('ai') === 'true';
  const page = Number(params.get('page') || 1);

  useEffect(() => { endpoints.catalog.facets().then(setFacets).catch(() => {}); }, []);

  useEffect(() => {
    setLoading(true);
    const query = { q, category, brand, sort, minPrice, maxPrice, minRating, inStock, featured, newArrival, page, limit: 12 };
    Object.keys(query).forEach((k) => (query[k] === '' || query[k] === false || query[k] === undefined) && delete query[k]);
    endpoints.catalog.list(query)
      .then(setResult)
      .catch(() => setResult({ items: [], pagination: { total: 0, page: 1, totalPages: 1 } }))
      .finally(() => setLoading(false));
  }, [q, category, brand, sort, minPrice, maxPrice, minRating, inStock, featured, newArrival, page]);

  useEffect(() => {
    if (!aiMode) { setAiItems(null); return; }
    endpoints.recommendations.personalized({ limit: 8, context: 'shop-ai' }).then((d) => setAiItems(d)).catch(() => setAiItems(null));
  }, [aiMode]);

  const update = (patch, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === false || v === null) next.delete(k); else next.set(k, String(v)); });
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const activeFilters = [category, brand, minPrice, maxPrice, minRating, inStock, featured, newArrival].filter(Boolean).length;

  return (
    <div className="container-app py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <SectionHeader title={q ? `Results for “${q}”` : aiMode ? 'AI Personalized Catalog' : 'Explore the catalog'}
            subtitle={`${result.pagination.total} products found${aiMode ? ' · ranked with hybrid ML on this page' : ''}`} />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => update({ ai: !aiMode })} className={`btn ${aiMode ? 'bg-navy-800 text-white dark:bg-accent-500' : 'btn-outline'}`}><FiCpu size={16} /> {aiMode ? 'AI ranking ON' : 'AI picks view'}</button>
          <button onClick={() => setMobileFilters(!mobileFilters)} className="btn-outline lg:hidden"><FiFilter size={16} /> Filters {activeFilters > 0 && `(${activeFilters})`}</button>
        </div>
      </div>

      {aiMode && aiItems && (
        <div className="card mb-8 border-accent-200 p-5 dark:border-accent-900/50">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="flex items-center gap-2 font-display text-base font-bold text-navy-900 dark:text-white"><FiZap size={17} className="text-accent-500" /> Your personalized top picks</h3>
              <p className="mt-0.5 text-xs text-ink-500">{aiItems.explanation} · strategy: {aiItems.strategy} · source: {aiItems.source}</p></div>
            {aiItems.degraded && <span className="badge bg-amber-100 text-amber-800">Computed backend fallback</span>}
          </div>
          <ProductGrid products={aiItems.items} showScores />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className={`card h-fit space-y-5 p-5 ${mobileFilters ? 'block' : 'hidden lg:block'}`}>
          <div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-display text-sm font-bold"><FiSliders size={16} /> Filters</h3>{activeFilters > 0 && <button onClick={() => setParams(new URLSearchParams())} className="text-xs font-semibold text-accent-600">Clear all</button>}</div>
          <div>
            <p className="label">Search</p>
            <div className="relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={14} /><input className="input pl-8" value={q} onChange={(e) => update({ q: e.target.value })} placeholder="Keyword…" /></div>
          </div>
          <div>
            <p className="label">Category</p>
            <div className="space-y-1">
              <button onClick={() => update({ category: '' })} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-sm ${!category ? 'bg-navy-800 font-semibold text-white' : 'hover:bg-ink-50 dark:hover:bg-navy-800'}`}>All categories</button>
              {(facets?.categories || []).map((c) => (
                <button key={c._id} onClick={() => update({ category: c.slug })} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-sm ${category === c.slug ? 'bg-navy-800 font-semibold text-white' : 'hover:bg-ink-50 dark:hover:bg-navy-800'}`}>{c.name}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Brand</p>
            <input className="input mb-2 text-xs" value={brandQuery} onChange={(e) => setBrandQuery(e.target.value)} placeholder="Filter brands…" />
            <div className="max-h-44 space-y-1 overflow-y-auto">
              <button onClick={() => update({ brand: '' })} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-sm ${!brand ? 'bg-navy-800 font-semibold text-white' : 'hover:bg-ink-50 dark:hover:bg-navy-800'}`}>All brands</button>
              {(facets?.brands || []).filter((b) => b.name.toLowerCase().includes(brandQuery.toLowerCase())).map((b) => (
                <button key={b._id} onClick={() => update({ brand: b.slug })} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-sm ${brand === b.slug ? 'bg-navy-800 font-semibold text-white' : 'hover:bg-ink-50 dark:hover:bg-navy-800'}`}>{b.name}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Price range ($)</p>
            <div className="flex items-center gap-2">
              <input type="number" min="0" className="input px-2 text-xs" placeholder="Min" value={minPrice} onChange={(e) => update({ minPrice: e.target.value })} />
              <span className="text-ink-400">–</span>
              <input type="number" min="0" className="input px-2 text-xs" placeholder="Max" value={maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} />
            </div>
          </div>
          <div>
            <p className="label">Minimum rating</p>
            <div className="flex gap-1.5">
              {[4, 4.5, 0].map((r) => <button key={r} onClick={() => update({ minRating: r || '' })} className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-semibold ${String(minRating) === String(r || '') ? 'border-navy-800 bg-navy-800 text-white' : 'border-ink-300 dark:border-navy-700'}`}>{r ? `${r}★+` : 'Any'}</button>)}
            </div>
          </div>
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => update({ inStock: e.target.checked })} /> In stock only</label>
            <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={featured} onChange={(e) => update({ featured: e.target.checked })} /> Featured only</label>
            <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={newArrival} onChange={(e) => update({ newArrival: e.target.checked })} /> New arrivals</label>
          </div>
        </aside>

        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white px-4 py-3 dark:border-navy-800 dark:bg-navy-900">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[['popular', 'Popularity'], ['newest', 'Newest'], ['price_asc', 'Price: Low to High'], ['price_desc', 'Price: High to Low'], ['rating', 'Top Rated'], ['discount', 'Biggest Discount']].map(([val, label]) => (
                <button key={val} onClick={() => update({ sort: val })} className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${sort === val ? 'bg-navy-800 text-white dark:bg-accent-500' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-navy-800'}`}>{label}</button>
              ))}
            </div>
            <span className="text-xs font-medium text-ink-500">{result.pagination.total} items</span>
          </div>
          {result.items.length ? <ProductGrid products={result.items} loading={loading} /> : loading ? <ProductGrid products={[]} loading /> : (
            <EmptyState icon="🔍" title="No products match those filters" description="Try widening your price range or clearing a filter to see more of the catalog." action={{ label: 'Reset filters', to: '/shop' }} />
          )}
          <Pagination page={result.pagination.page} totalPages={result.pagination.totalPages} onChange={(p) => { const next = new URLSearchParams(params); next.set('page', p); setParams(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </div>
      </div>
    </div>
  );
}
