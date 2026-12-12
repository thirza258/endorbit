import { Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import HomePage from "./pages/HomePage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import CheckoutSuccessPage from "./pages/CheckoutSuccessPage";
import OrdersPage from "./pages/OrdersPage";
import OrderDetailPage from "./pages/OrderDetailPage";
import SellerDashboardPage from "./pages/SellerDashboardPage";
import SellerProductsPage from "./pages/SellerProductsPage";
import SellerOrdersPage from "./pages/SellerOrdersPage";
import SellerAnalyticsPage from "./pages/SellerAnalyticsPage";
import ProductFormPage from "./pages/ProductFormPage";
import SellerProfilePage from "./pages/SellerProfilePage";
import WishlistPage from "./pages/WishlistPage";
import ReviewsPage from "./pages/ReviewsPage";
import NotificationsPage from "./pages/NotificationsPage";
import AccountPage from "./pages/AccountPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AiAssistantPage from "./pages/AiAssistantPage";
import AboutPage from "./pages/AboutPage";
import SimulationPolicyPage from "./pages/SimulationPolicyPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import TermsPage from "./pages/TermsPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="category/:slug" element={<ProductsPage />} />
        <Route path="search" element={<ProductsPage />} />
        <Route path="products/:slug" element={<ProductDetailPage />} />
        <Route path="sell" element={<ProductFormPage />} />
        <Route path="seller/dashboard" element={<SellerDashboardPage />} />
        <Route path="seller/products" element={<SellerProductsPage />} />
        <Route path="seller/products/new" element={<ProductFormPage />} />
        <Route path="seller/products/:id/edit" element={<ProductFormPage />} />
        <Route path="seller/orders" element={<SellerOrdersPage />} />
        <Route path="seller/analytics" element={<SellerAnalyticsPage />} />
        <Route path="sellers/:id" element={<SellerProfilePage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="checkout/:reference" element={<CheckoutSuccessPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:number" element={<OrderDetailPage />} />
        <Route path="wishlist" element={<WishlistPage />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="moderation" element={<AdminDashboardPage />} />
        <Route path="ai" element={<AiAssistantPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="simulation-policy" element={<SimulationPolicyPage />} />
        <Route path="privacy" element={<PrivacyPolicyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}