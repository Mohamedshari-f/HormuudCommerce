import { Link } from 'react-router-dom';
import { EmptyState } from '../components/UI.jsx';

export default function NotFound() {
  return (
    <div className="container-app py-12">
      <EmptyState icon="🧭" title="404 · Page not found" description="The page you're looking for doesn't exist or may have moved." action={{ label: 'Back to home', to: '/' }} />
      <div className="mt-4 text-center"><Link to="/shop" className="text-sm font-semibold text-accent-600 hover:underline">Browse the catalog instead →</Link></div>
    </div>
  );
}
