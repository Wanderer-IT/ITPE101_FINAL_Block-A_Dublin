import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import BottomNav from "./components/BottomNav";
import CartSheet from "./components/CartSheet";
import OfflineBanner from "./components/OfflineBanner";
import ReloadPrompt from "./components/ReloadPrompt";
import ProtectedRoute from "./components/ProtectedRoute";
import SkeletonLoader from "./components/SkeletonLoader";
import StaffNav from "./components/StaffNav";
import { useAuth } from "./context/AuthContext";

const Home = lazy(() => import("./pages/Home"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const AiAssistant = lazy(() => import("./pages/AiAssistant"));
const CartRoute = lazy(() => import("./pages/CartRoute"));
const Checkout = lazy(() => import("./pages/Checkout"));
const PaymentResult = lazy(() => import("./pages/PaymentResult"));
const Orders = lazy(() => import("./pages/Orders"));
const OrderDetail = lazy(() => import("./pages/OrderDetail"));
const Rewards = lazy(() => import("./pages/Rewards"));
const Profile = lazy(() => import("./pages/Profile"));
const Favorites = lazy(() => import("./pages/Favorites"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const NotFound = lazy(() => import("./pages/NotFound"));
// Staff (admin / barista) pages
const StaffOrders = lazy(() => import("./pages/staff/StaffOrders"));
const StaffOrderDetail = lazy(() => import("./pages/staff/StaffOrderDetail"));
const AdminDashboard = lazy(() => import("./pages/staff/AdminDashboard"));
const AdminProducts = lazy(() => import("./pages/staff/AdminProducts"));
const BaristaMenu = lazy(() => import("./pages/staff/BaristaMenu"));
const StaffHelp = lazy(() => import("./pages/staff/StaffHelp"));

// Pages that show the bottom tab bar. Checkout, product detail and payment pages use their own sticky action bar instead.
const NAV_PATHS = ["/", "/products", "/orders", "/rewards", "/profile", "/favorites", "/ai-assistant", "/contact"];

export default function App() {
  const location = useLocation();
  const { pathname } = location;
  const { user, isStaff } = useAuth();
  const showNav = NAV_PATHS.includes(pathname) || /^\/orders\/\d+$/.test(pathname);

  // Signed in as admin or barista: the staff app replaces the customer app. Customers never see these routes.
  if (isStaff) {
    return (
      <div className="app-shell has-nav">
        <OfflineBanner />
        <Suspense fallback={<main className="page" aria-busy="true"><SkeletonLoader variant="list" count={3} /></main>}>
          <Routes>
            <Route path="/staff" element={<Navigate to={user.role === "admin" ? "/staff/dashboard" : "/staff/orders"} replace />} />
            <Route path="/staff/orders" element={<StaffOrders />} />
            <Route path="/staff/orders/:id" element={<StaffOrderDetail />} />
            <Route path="/staff/menu" element={<BaristaMenu />} />
            <Route path="/staff/help" element={<StaffHelp />} />
            <Route element={<ProtectedRoute role="admin" />}>
              <Route path="/staff/dashboard" element={<AdminDashboard />} />
              <Route path="/staff/products" element={<AdminProducts />} />
            </Route>
            <Route path="*" element={<Navigate to="/staff" replace />} />
          </Routes>
        </Suspense>
        <StaffNav />
        <ReloadPrompt />
      </div>
    );
  }

  return (
    <div className={`app-shell${showNav ? " has-nav" : ""}`}>
      <OfflineBanner />
      <Suspense fallback={<main className="page" aria-busy="true"><SkeletonLoader variant="grid" count={4} /></main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Navigate to={{ pathname: "/", search: location.search }} replace />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/ai-assistant" element={<AiAssistant />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* customer-only pages */}
          <Route element={<ProtectedRoute />}>
            <Route path="/cart" element={<CartRoute />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/payment/success" element={<PaymentResult variant="success" />} />
            <Route path="/payment/cancelled" element={<PaymentResult variant="cancelled" />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
            <Route path="/rewards" element={<Rewards />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/favorites" element={<Favorites />} />
          </Route>

          {/* Staff pages live under /staff and only render for admin / barista accounts (see the staff branch above). */}
          <Route path="/staff/*" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {showNav && <BottomNav />}
      <CartSheet />
      <ReloadPrompt />
    </div>
  );
}
