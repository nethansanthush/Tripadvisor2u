import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { EnquiryModal, BookingModal } from './components/EnquiryBookingModals';
import { HomePage } from './pages/HomePage';
import { CategoryPage } from './pages/CategoryPage';
import { TransportPage } from './pages/TransportPage';
import { SearchPage } from './pages/SearchPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { MarketplacePage } from './pages/MarketplacePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopDetailPage } from './pages/ShopDetailPage';
import { InstallPage } from './pages/InstallPage';

const ROUTE_TITLE_KEYS = [
  { path: '/hotels', key: 'cat_hotels_title' },
  { path: '/restaurants', key: 'cat_restaurants_title' },
  { path: '/things-to-do', key: 'cat_thingsToDo_title' },
  { path: '/attractions', key: 'cat_attractions_title' },
  { path: '/transport', key: 'cat_transport_title' },
  { path: '/tours', key: 'cat_tours_title' },
  { path: '/deals', key: 'cat_deals_title' },
  { path: '/marketplace/product/', key: 'marketplaceProductSub', prefix: true },
  { path: '/marketplace/shop/', key: 'verifiedShopStorefront', prefix: true },
  { path: '/marketplace', key: 'marketTitle' },
  { path: '/search', key: 'searchPageTitle' },
  { path: '/listing/', key: 'verifiedListingDetails', prefix: true },
  { path: '/login', key: 'authLoginTitle' },
  { path: '/register', key: 'authRegisterTitle' },
  { path: '/forgot-password', key: 'authForgotTitle' },
  { path: '/reset-password', key: 'authResetTitle' },
  { path: '/dashboard/customer', key: 'customerDashSubtitle' },
  { path: '/dashboard/owner', key: 'ownerHubSubtitle' },
  { path: '/admin', key: 'navAdmin' },
  { path: '/dashboard/admin', key: 'navAdmin' },
  { path: '/install', key: 'installTitle' },
  { path: '/', key: 'brandSubtitle' },
];

function RouteMetaManager() {
  const { pathname } = useLocation();
  const { t, language } = useLanguage();

  useEffect(() => {
    const matched =
      ROUTE_TITLE_KEYS.find((r) => (r.prefix ? pathname.startsWith(r.path) : pathname === r.path)) ||
      ROUTE_TITLE_KEYS[ROUTE_TITLE_KEYS.length - 1];
    const resolvedTitle = matched.path === '/'
      ? `${t('siteName')} — ${t('heroHeadline')}`
      : `${t(matched.key)} — ${t('siteName')}`;
    document.title = resolvedTitle;

    const canonicalHref = `https://atoztourguide.com${pathname === '/' ? '/' : pathname}`;
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalHref);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', resolvedTitle);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalHref);

    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute('content', resolvedTitle);
  }, [pathname, language, t]);

  return null;
}

function AppShell() {
  const [enquiryListing, setEnquiryListing] = useState(null);
  const [bookingListing, setBookingListing] = useState(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <RouteMetaManager />
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/hotels" element={<CategoryPage categoryKey="hotels" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/restaurants" element={<CategoryPage categoryKey="restaurants" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/things-to-do" element={<CategoryPage categoryKey="things-to-do" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/attractions" element={<CategoryPage categoryKey="attractions" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/transport" element={<TransportPage onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/tours" element={<CategoryPage categoryKey="tours" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/deals" element={<CategoryPage categoryKey="deals" onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/marketing" element={<Navigate to="/marketplace" replace />} />
          <Route path="/marketplace/product/:id" element={<ProductDetailPage />} />
          <Route path="/marketplace/shop/:id" element={<ShopDetailPage />} />
          <Route path="/search" element={<SearchPage onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/listing/:id" element={<ListingDetailPage onEnquire={setEnquiryListing} onBook={setBookingListing} />} />
          <Route path="/install" element={<InstallPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/dashboard/customer" element={<CustomerDashboard />} />
          <Route path="/dashboard/owner" element={<OwnerDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/dashboard/admin" element={<AdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <MobileBottomNav />

      {enquiryListing && (
        <EnquiryModal listing={enquiryListing} onClose={() => setEnquiryListing(null)} />
      )}
      {bookingListing && (
        <BookingModal listing={bookingListing} onClose={() => setBookingListing(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <LanguageProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
