import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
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

const ROUTE_TITLES = [
  { path: '/hotels', title: 'Sri Lankan Hotels & Boutique Retreats — A to Z Tour Guide' },
  { path: '/restaurants', title: 'Sri Lankan Restaurants & Culinary Spots — A to Z Tour Guide' },
  { path: '/things-to-do', title: 'Things to Do Across Sri Lanka — A to Z Tour Guide' },
  { path: '/attractions', title: 'Attractions & Heritage Places — A to Z Tour Guide' },
  { path: '/transport', title: 'Islandwide Transport & Rentals — A to Z Tour Guide' },
  { path: '/tours', title: 'Curated Sri Lanka Tour Packages — A to Z Tour Guide' },
  { path: '/deals', title: 'Special Deals & Seasonal Promotions — A to Z Tour Guide' },
  { path: '/marketplace/product/', title: 'Marketplace Product — A to Z Tour Guide', prefix: true },
  { path: '/marketplace/shop/', title: 'Marketplace Shop — A to Z Tour Guide', prefix: true },
  { path: '/marketplace', title: 'Sri Lanka Marketplace & Shops — A to Z Tour Guide' },
  { path: '/search', title: 'Search Sri Lanka Places & Services — A to Z Tour Guide' },
  { path: '/listing/', title: 'Listing Details — A to Z Tour Guide', prefix: true },
  { path: '/login', title: 'Login — A to Z Tour Guide' },
  { path: '/register', title: 'Register Account — A to Z Tour Guide' },
  { path: '/forgot-password', title: 'Forgot Password — A to Z Tour Guide' },
  { path: '/reset-password', title: 'Reset Password — A to Z Tour Guide' },
  { path: '/dashboard/customer', title: 'Customer Dashboard — A to Z Tour Guide' },
  { path: '/dashboard/owner', title: 'Business Owner Dashboard — A to Z Tour Guide' },
  { path: '/admin', title: 'Platform Admin Dashboard — A to Z Tour Guide' },
  { path: '/dashboard/admin', title: 'Platform Admin Dashboard — A to Z Tour Guide' },
  { path: '/install', title: 'Install A to Z Tour Guide — A to Z Tour Guide' },
  { path: '/', title: 'A to Z Tour Guide — Sri Lanka Hotels, Tours, Transport & Island Wonders' },
];

function RouteMetaManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const matched =
      ROUTE_TITLES.find((r) => (r.prefix ? pathname.startsWith(r.path) : pathname === r.path)) ||
      ROUTE_TITLES[ROUTE_TITLES.length - 1];
    document.title = matched.title;

    const canonicalHref = `https://atoztourguide.com${pathname === '/' ? '/' : pathname}`;
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalHref);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', matched.title);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalHref);

    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute('content', matched.title);
  }, [pathname]);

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
