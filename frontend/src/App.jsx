import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import AccountLayout from './layouts/AccountLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';

import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderConfirmation from './pages/OrderConfirmation.jsx';
import Compare from './pages/Compare.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import NotFound from './pages/NotFound.jsx';

import Overview from './pages/account/Overview.jsx';
import Profile from './pages/account/Profile.jsx';
import Security from './pages/account/Security.jsx';
import Addresses from './pages/account/Addresses.jsx';
import Orders from './pages/account/Orders.jsx';
import Wishlist from './pages/account/Wishlist.jsx';
import RecentlyViewed from './pages/account/RecentlyViewed.jsx';
import MyReviews from './pages/account/MyReviews.jsx';
import Notifications from './pages/account/Notifications.jsx';
import RecommendationHistory from './pages/account/RecommendationHistory.jsx';
import Settings from './pages/account/Settings.jsx';

import AdminDashboard from './pages/admin/Dashboard.jsx';
import AdminProducts from './pages/admin/Products.jsx';
import AdminCategories from './pages/admin/Categories.jsx';
import AdminBrands from './pages/admin/Brands.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminCustomers from './pages/admin/Customers.jsx';
import AdminReviews from './pages/admin/Reviews.jsx';
import AdminMarketing from './pages/admin/Marketing.jsx';
import AdminRecommendations from './pages/admin/Recommendations.jsx';
import AdminSettings from './pages/admin/Settings.jsx';
import AdminProfile from './pages/admin/Profile.jsx';

function RequireAuth({ admin = false, children }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();
  if (loading) return <div className="container-app py-20"><div className="skeleton mx-auto h-40 max-w-md" /></div>;
  if (!user || (admin && !isAdmin)) return <Navigate to={admin ? '/admin/login' : `/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order-confirmation/:id" element={<OrderConfirmation />} />
        <Route path="compare" element={<Compare />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="admin/login" element={<AdminLogin />} />

        <Route path="account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
          <Route index element={<Overview />} />
          <Route path="profile" element={<Profile />} />
          <Route path="security" element={<Security />} />
          <Route path="addresses" element={<Addresses />} />
          <Route path="orders" element={<Orders />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="recently-viewed" element={<RecentlyViewed />} />
          <Route path="reviews" element={<MyReviews />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="recommendations" element={<RecommendationHistory />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
        <Route index element={<AdminDashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="brands" element={<AdminBrands />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="marketing" element={<AdminMarketing />} />
        <Route path="recommendations" element={<AdminRecommendations />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>

      <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
    </Routes>
  );
}

function RequireAdmin({ children }) {
  return <RequireAuth admin>{children}</RequireAuth>;
}
