import { useWishlist } from '../../context/WishlistContext.jsx';
import ProductGrid from '../../components/ProductGrid.jsx';
import { EmptyState } from '../../components/UI.jsx';

export default function Wishlist() {
  const { products } = useWishlist();
  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-bold">Wishlist</h1>
      <p className="mb-6 text-sm text-ink-500">Saved products. Wishlist actions are also logged as recommendation signals. Use the heart icon to remove an item.</p>
      {products.length ? <ProductGrid products={products} /> : (
        <EmptyState icon="❤️" title="Your wishlist is empty" description="Tap the heart on any product to save it here." action={{ label: 'Explore products', to: '/shop' }} />
      )}
    </div>
  );
}
