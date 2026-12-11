import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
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

function AppShell() {
  const [enquiryListing, setEnquiryListing] = useState(null);
  const [bookingListing, setBookingListing] = useState(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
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
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
