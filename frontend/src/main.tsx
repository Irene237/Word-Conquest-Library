import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth-context'
import { CartProvider } from './lib/cart-context'
import { PreferencesProvider } from './lib/preferences-context'
import App from './App'
import RegisterPage from './pages/RegisterPage'
import CatalogPage from './pages/CatalogPage'
import BookDetailPage from './pages/BookDetailPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import ProfilePage from './pages/ProfilePage'
import MyReviewsPage from './pages/MyReviewsPage'
import FavoritesPage from './pages/FavoritesPage'
import AddressesPage from './pages/AddressesPage'
import PaymentReturnPage from './pages/PaymentReturnPage'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AdminBooksPage from './pages/AdminBooksPage'
import AdminStockPage from './pages/AdminStockPage'
import AdminOrdersPage from './pages/AdminOrdersPage'
import AdminPacksPromotionsPage from './pages/AdminPacksPromotionsPage'
import AdminRefundsPage from './pages/AdminRefundsPage'
import {
  LoginPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  VerificationPage,
  VerificationSuccessPage,
} from './pages/AuthPages'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider>
        <CartProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/catalogue" element={<CatalogPage />} />
          <Route path="/livres/:slug" element={<BookDetailPage />} />
          <Route path="/panier" element={<CartPage />} />
        <Route path="/commande" element={<CheckoutPage />} />
          <Route path="/mes-commandes" element={<OrdersPage />} />
          <Route path="/mon-compte" element={<ProfilePage />} />
          <Route path="/mes-avis" element={<MyReviewsPage />} />
          <Route path="/mes-favoris" element={<FavoritesPage />} />
          <Route path="/mes-adresses" element={<AddressesPage />} />
          <Route path="/payment/return" element={<PaymentReturnPage />} />
          <Route path="/inscription" element={<RegisterPage />} />
          <Route path="/connexion" element={<LoginPage />} />
          <Route path="/admin/connexion" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/livres" element={<AdminBooksPage />} />
          <Route path="/admin/stocks" element={<AdminStockPage />} />
          <Route path="/admin/commandes" element={<AdminOrdersPage />} />
          <Route path="/admin/packs-promotions" element={<AdminPacksPromotionsPage />} />
          <Route path="/admin/remboursements" element={<AdminRefundsPage />} />
          <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
          <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
          <Route path="/renvoyer-verification" element={<VerificationPage />} />
          <Route path="/verification-reussie" element={<VerificationSuccessPage />} />
          <Route path="*" element={<App />} />
        </Routes>
        </CartProvider>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)




