import ProductCard from './ProductCard.jsx';

export default function ProductGrid({ products = [], loading = false, columns = 4, showScores = false }) {
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' }[columns] || 'sm:grid-cols-2 lg:grid-cols-4';
  if (loading) return <div className={`grid grid-cols-1 gap-5 ${cols}`}>{Array.from({ length: columns }).map((_, i) => <ProductSkeleton key={i} />)}</div>;
  return (
    <div className={`grid grid-cols-1 gap-5 ${cols}`}>
      {products.map((item) => {
        const product = item.product || item;
        return <ProductCard key={product._id} product={product} score={showScores ? item.score : undefined} method={item.method} />;
      })}
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-4 w-5/6" />
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-6 w-1/4" />
        <div className="skeleton h-9 w-full" />
      </div>
    </div>
  );
}
