import { useEffect, useState } from 'react';
import { endpoints } from '../../services/endpoints.js';
import ProductGrid from '../../components/ProductGrid.jsx';
import { EmptyState } from '../../components/UI.jsx';

export default function RecentlyViewed() {
  const [products, setProducts] = useState([]);
  useEffect(() => { endpoints.interactions.recentlyViewed().then(setProducts).catch(() => {}); }, []);
  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-bold">Recently viewed</h1>
      <p className="mb-6 text-sm text-ink-500">Derived from your actual view interaction history and used to refine your AI profile.</p>
      {products.length ? <ProductGrid products={products} /> : <EmptyState icon="👀" title="No browsing history yet" description="Products you view will show up here." action={{ label: 'Browse catalog', to: '/shop' }} />}
    </div>
  );
}
