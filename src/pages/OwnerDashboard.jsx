import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PlusCircle, Megaphone, UploadCloud, Building2, CalendarCheck, Send, MessageCircle, Pencil, Store, ShoppingBag, Trash2, Car, Camera } from 'lucide-react';
import {
  apiRequest,
  assetUrl,
  buildWhatsAppUrl,
  ADVERTISEMENT_TYPES,
  TRANSPORT_TYPES,
  PRODUCT_CATEGORIES,
  PRODUCT_AVAILABILITY,
  formatLkr,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import {
  useTaxonomy,
  MainCategorySelect,
  SubCategorySelect,
  LanguageFilterGroup,
} from '../components/TaxonomyFilters';
import { useLanguage } from '../context/LanguageContext';
import { buildGoogleMapsPlaceUrl } from '../../shared/mapsLocation';

export function OwnerDashboard() {
  const { t, tCat, tSubCategory, tBusinessType, tProvince, tDistrict, tDsDivision, tGsDivision, tStatus, tProductCategory, tAdType, tOption, tPrice } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [shop, setShop] = useState(null);
  const [ownerProfile, setOwnerProfile] = useState(null);
  const [uploadingProfileSlot, setUploadingProfileSlot] = useState(null);
  const [products, setProducts] = useState([]);
  const [marketEnquiries, setMarketEnquiries] = useState([]);
  const [bookingNotes, setBookingNotes] = useState({});
  const [sellerEnqNotes, setSellerEnqNotes] = useState({});
  const [editingListingId, setEditingListingId] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [tab, setTab] = useState(searchParams.get('tab') || 'listings');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const { categories, languages: availableLanguages } = useTaxonomy();
  const [loc, setLoc] = useState({ country: 'Sri Lanka', province: '', district: '', ds_division: '', gs_division: '', gn_division_id: '', town: '' });
  const [shopLoc, setShopLoc] = useState({ country: 'Sri Lanka', province: '', district: '', ds_division: '', town: '' });
  const [adLoc, setAdLoc] = useState({ country: 'Sri Lanka', province: 'Western', district: 'Colombo', ds_division: '', town: '' });
  const FUEL_TYPES = ['Diesel', 'Petrol', 'Hybrid', 'Electric'];
  const TRANSMISSION_TYPES = ['Automatic', 'Manual'];
  const defaultVehicleForm = (transportType = 'Car Rentals') => ({
    brand: '',
    model: '',
    year: '',
    seating_capacity: transportType === 'Van Rentals' ? 14 : transportType === 'Bike Rentals' ? 2 : 4,
    fuel_type: transportType === 'Van Rentals' ? 'Diesel' : 'Petrol',
    transmission: 'Automatic',
    air_conditioning: transportType !== 'Bike Rentals',
    driver_included: transportType !== 'Bike Rentals',
    self_drive: transportType === 'Bike Rentals',
    luggage_capacity: '',
  });
  const [vehicleForm, setVehicleForm] = useState(() => defaultVehicleForm('Car Rentals'));
  const [listingForm, setListingForm] = useState({
    name: '',
    category: 'hotels',
    sub_category_id: '',
    sub_category: '',
    transport_type: TRANSPORT_TYPES[0],
    language_ids: [],
    short_description: '',
    description: '',
    address: '',
    facilities: 'Wi-Fi, Parking, A/C',
    price_lkr: 15000,
    price_unit: 'per night',
    bookable: true,
    availability: 'Available Daily',
    contact_phone: '',
    contact_email: '',
    whatsapp_number: '',
    website_url: '',
    images: [],
  });

  const [adForm, setAdForm] = useState({
    listing_id: '',
    ad_type: ADVERTISEMENT_TYPES[0],
    title: '',
    description: '',
    target_province: 'Western',
    target_district: 'Colombo',
    target_category: 'hotels',
    discount_text: '',
    start_date: '',
    end_date: '',
  });

  const [shopForm, setShopForm] = useState({
    name: '',
    tagline: '',
    description: '',
    category: PRODUCT_CATEGORIES[0],
    address: '',
    contact_phone: '',
    contact_email: '',
    whatsapp_number: '',
    website_url: '',
    logo_image: '',
    banner_image: '',
  });

  const [productForm, setProductForm] = useState({
    name: '',
    short_description: '',
    description: '',
    category: PRODUCT_CATEGORIES[0],
    price_lkr: 2500,
    price_unit: 'per item',
    quantity: 10,
    availability: PRODUCT_AVAILABILITY[0],
    whatsapp_number: '',
    contact_phone: '',
    pickup_or_delivery: 'Islandwide Delivery & Shop Pickup',
    images: [],
  });

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && paramTab !== tab) {
      setTab(paramTab);
    }
  }, [searchParams, tab]);

  const loadOwnerData = useCallback(async () => {
    try {
      const [lRes, aRes, bRes, eRes, sRes, pRes, meRes, profRes] = await Promise.all([
        apiRequest('/api/owner/listings'),
        apiRequest('/api/owner/advertisements'),
        apiRequest('/api/owner/bookings'),
        apiRequest('/api/owner/enquiries'),
        apiRequest('/api/owner/shop'),
        apiRequest('/api/owner/products'),
        apiRequest('/api/owner/marketplace-enquiries'),
        apiRequest('/api/owner/profile').catch(() => ({ profile: null })),
      ]);
      setListings(lRes.listings || []);
      setAds(aRes.advertisements || []);
      setBookings(bRes.bookings || []);
      setEnquiries(eRes.enquiries || []);
      setProducts(pRes.products || []);
      setMarketEnquiries(meRes.enquiries || []);
      setOwnerProfile(profRes?.profile || null);
      const activeShop = sRes.shop || null;
      setShop(activeShop);
      if (activeShop) {
        setShopForm({
          name: activeShop.name || '',
          tagline: activeShop.tagline || '',
          description: activeShop.description || '',
          category: activeShop.category || PRODUCT_CATEGORIES[0],
          address: activeShop.address || '',
          contact_phone: activeShop.contact_phone || '',
          contact_email: activeShop.contact_email || '',
          whatsapp_number: activeShop.whatsapp_number || '',
          website_url: activeShop.website_url || '',
          logo_image: activeShop.logo_image || '',
          banner_image: activeShop.banner_image || '',
        });
        setShopLoc({
          country: activeShop.country || 'Sri Lanka',
          province: activeShop.province || '',
          district: activeShop.district || '',
          ds_division: activeShop.ds_division || '',
          town: activeShop.town || '',
        });
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'business_owner' || user.role === 'admin')) {
      loadOwnerData();
      setListingForm((prev) => ({
        ...prev,
        contact_phone: prev.contact_phone || user.phone || '+94 77 000 0000',
        contact_email: prev.contact_email || user.email || '',
        whatsapp_number: prev.whatsapp_number || user.whatsapp || user.phone || '+94770000000',
      }));
      setShopForm((prev) => ({
        ...prev,
        contact_phone: prev.contact_phone || user.phone || '',
        contact_email: prev.contact_email || user.email || '',
        whatsapp_number: prev.whatsapp_number || user.whatsapp || user.phone || '',
      }));
      setProductForm((prev) => ({
        ...prev,
        contact_phone: prev.contact_phone || user.phone || '',
        whatsapp_number: prev.whatsapp_number || user.whatsapp || user.phone || '',
      }));
    }
  }, [user, loadOwnerData]);

  if (authLoading) return <div className="container section"><div className="panel">{t('checkingSession')}</div></div>;
  if (!user || (user.role !== 'business_owner' && user.role !== 'admin')) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('ownerAccessRequiredTitle')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {t('ownerAccessRequiredDesc')}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login?next=/dashboard/owner" className="btn btn-primary btn-sm">{t('navLogin')}</Link>
            <Link to="/register" className="btn btn-secondary btn-sm">{t('registerBusinessAccountBtn')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError('');
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    try {
      const res = await apiRequest('/api/upload', { method: 'POST', body: fd });
      setListingForm((prev) => ({ ...prev, images: [...prev.images, ...(res.urls || [])] }));
      setMessage(`${res.urls.length} photo(s) uploaded to server.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProfilePhotoUpload = async (slot, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(String(file.type || '').toLowerCase())) {
      setError(`${t('photoLabelPrefix')} ${slot}: ${t('authPhotoInvalidType')}`);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`${t('photoLabelPrefix')} ${slot}: ${t('authPhotoTooLarge')}`);
      e.target.value = '';
      return;
    }
    setUploadingProfileSlot(slot);
    try {
      const fd = new FormData();
      fd.append('slot', String(slot));
      fd.append('photo', file);
      const res = await apiRequest('/api/owner/profile/photos', { method: 'POST', body: fd });
      if (res.profile) {
        setOwnerProfile(res.profile);
      }
      setMessage(res.message || `Business Profile Photo ${slot} uploaded.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingProfileSlot(null);
      e.target.value = '';
    }
  };

  const resetListingForm = (category = 'hotels', transportType = TRANSPORT_TYPES[0]) => {
    setEditingListingId(null);
    setListingForm((prev) => ({
      ...prev,
      name: '',
      category,
      sub_category_id: '',
      sub_category: '',
      transport_type: transportType,
      language_ids: [],
      short_description: '',
      description: '',
      address: '',
      facilities: category === 'transport' ? 'A/C, GPS, Insurance Included' : 'Wi-Fi, Parking, A/C',
      price_lkr: category === 'transport' ? 18000 : 15000,
      price_unit: category === 'transport' ? 'per day' : 'per night',
      bookable: true,
      availability: 'Available Daily',
      website_url: '',
      images: [],
    }));
    setVehicleForm(defaultVehicleForm(transportType));
    setLoc({ country: 'Sri Lanka', province: '', district: '', ds_division: '', gs_division: '', gn_division_id: '', town: '' });
  };

  const openListingPreset = (preset) => {
    setError('');
    setMessage('');
    if (preset === 'van') {
      resetListingForm('transport', 'Van Rentals');
    } else if (preset === 'vehicle') {
      resetListingForm('transport', 'Car Rentals');
    } else {
      resetListingForm('hotels', TRANSPORT_TYPES[0]);
    }
    switchTab('add-listing');
  };

  const startEditListing = (l) => {
    setError('');
    setMessage('');
    setEditingListingId(l.id);
    const tType = l.transport_type || TRANSPORT_TYPES[0];
    setListingForm({
      name: l.name || '',
      category: l.category || 'hotels',
      sub_category_id: l.sub_category_id ? String(l.sub_category_id) : '',
      sub_category: l.sub_category || '',
      transport_type: tType,
      language_ids: Array.isArray(l.languages) ? l.languages.map((lg) => String(lg.code || lg.id)) : [],
      short_description: l.short_description || '',
      description: l.description || '',
      address: l.address || '',
      facilities: Array.isArray(l.facilities) ? l.facilities.join(', ') : '',
      price_lkr: Number(l.price_lkr || 0),
      price_unit: l.price_unit || (l.category === 'transport' ? 'per day' : 'per night'),
      bookable: Boolean(l.bookable),
      availability: l.availability || 'Available Daily',
      contact_phone: l.contact_phone || user.phone || '',
      contact_email: l.contact_email || user.email || '',
      whatsapp_number: l.whatsapp_number || user.whatsapp || '',
      website_url: l.website_url || '',
      images: Array.isArray(l.images) ? l.images : [],
    });
    const specs = l.vehicle_specs && typeof l.vehicle_specs === 'object' ? l.vehicle_specs : {};
    setVehicleForm({
      ...defaultVehicleForm(tType),
      ...specs,
      seating_capacity: specs.seating_capacity ?? (tType === 'Van Rentals' ? 14 : tType === 'Bike Rentals' ? 2 : 4),
    });
    setLoc({
      country: l.country || 'Sri Lanka',
      province: l.province || '',
      district: l.district || '',
      ds_division: l.ds_division || '',
      gs_division: l.gn_division?.name || '',
      gn_division_id: l.gn_division_id ? String(l.gn_division_id) : '',
      town: l.town || '',
    });
    switchTab('add-listing');
  };

  const handleCreateOrUpdateListing = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const isTransport = listingForm.category === 'transport';
      const payload = {
        ...listingForm,
        ...loc,
        sub_category_id: listingForm.sub_category_id ? Number(listingForm.sub_category_id) : null,
        gn_division_id: loc.gn_division_id ? Number(loc.gn_division_id) : null,
        languages: listingForm.language_ids || [],
        transport_type: isTransport ? listingForm.transport_type : null,
        vehicle_specs: isTransport
          ? {
              ...vehicleForm,
              vehicle_type: listingForm.transport_type,
              seating_capacity: Number(vehicleForm.seating_capacity || 0),
            }
          : undefined,
      };
      if (editingListingId) {
        const res = await apiRequest(`/api/owner/listings/${editingListingId}`, {
          method: 'PATCH',
          body: payload,
        });
        setMessage(
          `Listing "${res.listing.name}" updated — Status: PENDING ADMIN APPROVAL. Public visitors will see the updates once an Admin approves it.`
        );
      } else {
        const res = await apiRequest('/api/owner/listings', { method: 'POST', body: payload });
        setMessage(
          `Listing "${res.listing.name}" submitted — Status: PENDING ADMIN APPROVAL. It will remain hidden from public search until approved by an Admin.`
        );
      }
      resetListingForm();
      await loadOwnerData();
      switchTab('listings');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleBookingStatus = async (bookingId, status) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: { status, owner_notes: bookingNotes[bookingId] ?? undefined },
      });
      setMessage(`Booking #${bookingId} updated to ${status}.`);
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEnquiryStatus = async (enquiryId, status) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/owner/enquiries/${enquiryId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setMessage(`Enquiry #${enquiryId} marked ${status}.`);
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateAd = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest('/api/owner/advertisements', {
        method: 'POST',
        body: {
          ...adForm,
          target_province: adLoc.province || '',
          target_district: adLoc.district || '',
        },
      });
      setMessage(
        `Advertisement "${res.advertisement.title}" (${res.advertisement.ad_type}) submitted as PENDING for Admin approval.`
      );
      setAdForm((prev) => ({ ...prev, title: '', description: '', discount_text: '' }));
      await loadOwnerData();
      setTab('ads');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleShopImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const fd = new FormData();
    fd.append('photos', file);
    try {
      const res = await apiRequest('/api/upload', { method: 'POST', body: fd });
      if (res.urls?.[0]) {
        setShopForm((prev) => ({ ...prev, [field]: res.urls[0] }));
        setMessage('Shop image uploaded.');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProductPhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError('');
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    try {
      const res = await apiRequest('/api/upload', { method: 'POST', body: fd });
      setProductForm((prev) => ({ ...prev, images: [...prev.images, ...(res.urls || [])] }));
      setMessage(`${res.urls.length} product photo(s) uploaded.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveShop = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload = { ...shopForm, ...shopLoc };
      if (shop) {
        const res = await apiRequest('/api/owner/shop', { method: 'PATCH', body: payload });
        setMessage(`Shop "${res.shop.name}" updated and submitted as ${res.shop.status} for Admin approval.`);
      } else {
        const res = await apiRequest('/api/owner/shop', { method: 'POST', body: payload });
        setMessage(`Shop "${res.shop.name}" created with status ${res.shop.status}. It will appear publicly once approved by Admin.`);
      }
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductForm({
      name: '',
      short_description: '',
      description: '',
      category: PRODUCT_CATEGORIES[0],
      price_lkr: 2500,
      price_unit: 'per item',
      quantity: 10,
      availability: PRODUCT_AVAILABILITY[0],
      whatsapp_number: shop?.whatsapp_number || user.whatsapp || user.phone || '',
      contact_phone: shop?.contact_phone || user.phone || '',
      pickup_or_delivery: 'Islandwide Delivery & Shop Pickup',
      images: [],
    });
  };

  const startEditProduct = (p) => {
    setError('');
    setMessage('');
    setEditingProductId(p.id);
    setProductForm({
      name: p.name || '',
      short_description: p.short_description || '',
      description: p.description || '',
      category: p.category || PRODUCT_CATEGORIES[0],
      price_lkr: Number(p.price_lkr || 0),
      price_unit: p.price_unit || 'per item',
      quantity: Number(p.quantity ?? 1),
      availability: p.availability || PRODUCT_AVAILABILITY[0],
      whatsapp_number: p.whatsapp_number || shop?.whatsapp_number || '',
      contact_phone: p.contact_phone || shop?.contact_phone || '',
      pickup_or_delivery: p.pickup_or_delivery || 'Islandwide Delivery & Shop Pickup',
      images: Array.isArray(p.images) ? p.images : [],
    });
    switchTab('products');
  };

  const handleCreateOrUpdateProduct = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      if (editingProductId) {
        const res = await apiRequest(`/api/owner/products/${editingProductId}`, {
          method: 'PATCH',
          body: productForm,
        });
        setMessage(`Product "${res.product.name}" updated and set to ${res.product.status} for Admin approval.`);
      } else {
        const res = await apiRequest('/api/owner/products', {
          method: 'POST',
          body: { ...productForm, shop_id: shop?.id },
        });
        setMessage(`Product "${res.product.name}" submitted as ${res.product.status}. It remains hidden publicly until approved by Admin.`);
      }
      resetProductForm();
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProduct = async (productId) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/owner/products/${productId}`, { method: 'DELETE' });
      setMessage(`Product #${productId} deleted.`);
      if (editingProductId === productId) resetProductForm();
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarketEnquiryStatus = async (enquiryId, status) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/owner/marketplace-enquiries/${enquiryId}/status`, {
        method: 'PATCH',
        body: { status, seller_notes: sellerEnqNotes[enquiryId] ?? undefined },
      });
      setMessage(`Marketplace Enquiry #${enquiryId} marked ${status}.`);
      await loadOwnerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const statusBadge = (status) => {
    if (status === 'APPROVED') return 'badge-green';
    if (status === 'REJECTED') return 'badge-rose';
    return 'badge-amber';
  };

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle={t('ownerHubSubtitle')} to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0 }}>
              <Building2 size={20} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
              {user.name}
            </h1>
            <p className="section-sub">{t('ownerHubSubLine')}</p>
            {ownerProfile && (
              <p className="section-sub" style={{ marginTop: 4, color: 'var(--green-bright)' }}>
                {t('ownerRegisteredBusinessPrefix')} <strong>{ownerProfile.business_name}</strong> ({tBusinessType(ownerProfile.business_type)}) •{' '}
                {[ownerProfile.town, ownerProfile.gn_division ? tGsDivision(ownerProfile.gn_division) : '', ownerProfile.district ? tDistrict(ownerProfile.district) : '', ownerProfile.province ? tProvince(ownerProfile.province) : ''].filter(Boolean).join(', ')}
                {ownerProfile.registration_number ? ` • ${t('ownerRegNoPrefix')} ${ownerProfile.registration_number}` : ''}
              </p>
            )}
          </div>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="pill-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`pill-tab ${tab === 'listings' ? 'active' : ''}`} onClick={() => switchTab('listings')}>
          {t('ownerTabListings')} ({listings.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'add-listing' ? 'active' : ''}`} onClick={() => switchTab('add-listing')}>
          <PlusCircle size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {editingListingId ? t('ownerTabEditListing') : t('ownerTabAddListing')}
        </button>
        <button type="button" className={`pill-tab ${tab === 'bookings' ? 'active' : ''}`} onClick={() => switchTab('bookings')}>
          <CalendarCheck size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabBookings')} ({bookings.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'enquiries' ? 'active' : ''}`} onClick={() => switchTab('enquiries')}>
          <Send size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabEnquiries')} ({enquiries.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'ads' ? 'active' : ''}`} onClick={() => switchTab('ads')}>
          {t('ownerTabAds')} ({ads.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'request-ad' ? 'active' : ''}`} onClick={() => switchTab('request-ad')}>
          <Megaphone size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabRequestAd')}
        </button>
        <button type="button" className={`pill-tab ${tab === 'shop' ? 'active' : ''}`} onClick={() => switchTab('shop')}>
          <Store size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabShop')} {shop ? `(${tStatus(shop.status)})` : ''}
        </button>
        <button type="button" className={`pill-tab ${tab === 'products' ? 'active' : ''}`} onClick={() => switchTab('products')}>
          <ShoppingBag size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabProducts')} ({products.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'marketplace-enquiries' ? 'active' : ''}`} onClick={() => switchTab('marketplace-enquiries')}>
          <MessageCircle size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabMarketEnquiries')} ({marketEnquiries.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'profile' ? 'active' : ''}`} onClick={() => switchTab('profile')}>
          <Camera size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('ownerTabProfile')}
        </button>
      </div>

      {tab === 'listings' && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0 }}>{t('ownerSubmittedHeading')}</h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {t('ownerPublicVisibilityNote')}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openListingPreset('business')}>
                <PlusCircle size={14} /> {t('ownerAddBusinessBtn')}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openListingPreset('vehicle')}>
                <Car size={14} /> {t('ownerAddVehicleBtn')}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openListingPreset('van')}>
                <Car size={14} /> {t('ownerAddVanBtn')}
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('thBusinessName')}</th>
                  <th>{t('thCategory')}</th>
                  <th>{t('thLocation')}</th>
                  <th>{t('thWebsite')}</th>
                  <th>{t('thPrice')}</th>
                  <th>{t('thApprovalStatus')}</th>
                  <th>{t('thAdminNotes')}</th>
                  <th>{t('thAction')}</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link to={`/listing/${l.id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                        {l.name}
                      </Link>
                    </td>
                    <td>{tSubCategory(l.transport_type) || tCat(l.category)?.label || l.category}</td>
                    <td>{[tGsDivision(l.gn_division) || l.town, l.ds_division ? tDsDivision(l.ds_division) : '', l.district ? tDistrict(l.district) : ''].filter(Boolean).join(', ')}</td>
                    <td>
                      {l.website_url ? (
                        <a href={l.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                          {l.website_url}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{tPrice(l.price_lkr, l.price_unit)}</td>
                    <td><span className={`badge ${statusBadge(l.status)}`}>{tStatus(l.status)}</span></td>
                    <td>{l.admin_notes || '—'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEditListing(l)}>
                        <Pencil size={13} /> {t('ownerEditResubmitBtn')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'add-listing' && (
        <form onSubmit={handleCreateOrUpdateListing} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ margin: 0 }}>
              {editingListingId
                ? `${t('ownerEditResubmitTitlePrefix')}${editingListingId}`
                : listingForm.category === 'transport' && listingForm.transport_type === 'Van Rentals'
                  ? t('ownerSubmitNewVan')
                  : listingForm.category === 'transport'
                    ? t('ownerSubmitNewVehicle')
                    : t('ownerSubmitNewBusiness')}
            </h2>
            {editingListingId && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  resetListingForm();
                  switchTab('listings');
                }}
              >
                {t('cancelEditBtn')}
              </button>
            )}
          </div>

          {!editingListingId && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t('ownerListingTypeLabel')}</span>
              <button
                type="button"
                className={`pill-tab ${listingForm.category !== 'transport' ? 'active' : ''}`}
                onClick={() => openListingPreset('business')}
              >
                {t('ownerAddBusinessBtn')}
              </button>
              <button
                type="button"
                className={`pill-tab ${listingForm.category === 'transport' && listingForm.transport_type !== 'Van Rentals' ? 'active' : ''}`}
                onClick={() => openListingPreset('vehicle')}
              >
                {t('ownerAddVehicleBtn')}
              </button>
              <button
                type="button"
                className={`pill-tab ${listingForm.category === 'transport' && listingForm.transport_type === 'Van Rentals' ? 'active' : ''}`}
                onClick={() => openListingPreset('van')}
              >
                {t('ownerAddVanBtn')}
              </button>
            </div>
          )}

          <div className="alert alert-info" style={{ marginBottom: 0, fontSize: '0.85rem' }}>
            {editingListingId
              ? t('ownerEditApprovalNote')
              : t('ownerSimpleFlowNote')}
          </div>

          <div className="form-grid">
            <div className="field">
              <label>
                {listingForm.category === 'transport' && listingForm.transport_type === 'Van Rentals'
                  ? t('ownerVanTitleRequired')
                  : listingForm.category === 'transport'
                    ? t('ownerVehicleNameRequired')
                    : t('ownerBusinessServiceNameRequired')}
              </label>
              <input
                className="input"
                placeholder={
                  listingForm.category === 'transport' && listingForm.transport_type === 'Van Rentals'
                    ? 'e.g., Lanka KDH High-Roof 14-Seater Van'
                    : listingForm.category === 'transport'
                      ? 'e.g., Colombo Hybrid Sedan Rental'
                      : 'e.g., Cinnamon Crest Sanctuary'
                }
                value={listingForm.name}
                onChange={(e) => setListingForm({ ...listingForm, name: e.target.value })}
                required
              />
            </div>
            <MainCategorySelect
              categories={categories}
              value={listingForm.category}
              includeAllOption={false}
              label={t('mainCategory')}
              required
              onChange={(nextCat) => {
                setListingForm({
                  ...listingForm,
                  category: nextCat,
                  sub_category_id: '',
                  sub_category: '',
                  price_unit: nextCat === 'transport' ? 'per day' : 'per night',
                });
              }}
            />
            <SubCategorySelect
              categories={categories}
              mainCategory={listingForm.category}
              value={listingForm.sub_category_id}
              valueKey="id"
              includeAllOption={false}
              label={t('subCategory')}
              onChange={(nextSubId) => {
                const catSubs = categories.find((c) => c.key === listingForm.category)?.sub_categories || [];
                const matchedSub = catSubs.find((sc) => String(sc.id) === String(nextSubId));
                const nextSubName = matchedSub?.name || '';
                const nextTransportType = listingForm.category === 'transport'
                  ? (nextSubName || listingForm.transport_type)
                  : listingForm.transport_type;
                setListingForm({
                  ...listingForm,
                  sub_category_id: nextSubId,
                  sub_category: nextSubName,
                  transport_type: nextTransportType,
                });
                if (listingForm.category === 'transport' && nextSubName) {
                  setVehicleForm((prev) => ({
                    ...prev,
                    seating_capacity: nextSubName === 'Van Rentals' ? 14 : nextSubName === 'Bike Rentals' ? 2 : prev.seating_capacity || 4,
                    air_conditioning: nextSubName === 'Bike Rentals' ? false : prev.air_conditioning,
                  }));
                }
              }}
            />
            {listingForm.category === 'transport' &&
            !['Guide Only', 'Driver Only'].includes(listingForm.sub_category || listingForm.transport_type) && (
              <div className="field">
                <label>{t('ownerTransportSubTypeRequired')}</label>
                <select
                  className="select"
                  value={listingForm.transport_type}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setListingForm({ ...listingForm, transport_type: nextType });
                    setVehicleForm((prev) => ({
                      ...prev,
                      seating_capacity: nextType === 'Van Rentals' ? 14 : nextType === 'Bike Rentals' ? 2 : prev.seating_capacity || 4,
                      air_conditioning: nextType === 'Bike Rentals' ? false : prev.air_conditioning,
                    }));
                  }}
                >
                  {TRANSPORT_TYPES.map((tp) => (
                    <option key={tp} value={tp}>{tSubCategory(tp)}</option>
                  ))}
                  {listingForm.sub_category && !TRANSPORT_TYPES.includes(listingForm.sub_category) && (
                    <option value={listingForm.sub_category}>{tSubCategory(listingForm.sub_category)}</option>
                  )}
                </select>
              </div>
            )}
            <div className="field">
              <label>{listingForm.category === 'transport' ? t('ownerRentalRateLabel') : t('ownerPriceLabel')}</label>
              <input
                type="number"
                min={0}
                className="input"
                value={listingForm.price_lkr}
                onChange={(e) => setListingForm({ ...listingForm, price_lkr: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>{t('ownerPriceUnitLabel')}</label>
              <input
                className="input"
                placeholder={listingForm.category === 'transport' ? 'per day / per transfer / per km' : 'per night / per day / per person'}
                value={listingForm.price_unit}
                onChange={(e) => setListingForm({ ...listingForm, price_unit: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t('availability')}</label>
              <input
                className="input"
                value={listingForm.availability}
                onChange={(e) => setListingForm({ ...listingForm, availability: e.target.value })}
              />
            </div>
          </div>

          {listingForm.category === 'transport' &&
            !['Guide Only', 'Driver Only'].includes(listingForm.sub_category || listingForm.transport_type) && (
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--green-bright)', fontWeight: 700, fontSize: '0.96rem' }}>
                <Car size={16} />{' '}
                {listingForm.transport_type === 'Van Rentals'
                  ? t('vanSpecsTitle')
                  : `${tSubCategory(listingForm.transport_type)} — ${t('vehicleSpecsTitle')}`}
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>{t('ownerVehicleBrandRequired')}</label>
                  <input
                    className="input"
                    placeholder={listingForm.transport_type === 'Van Rentals' ? 'e.g., Toyota, Nissan' : 'e.g., Toyota, Honda, Suzuki'}
                    value={vehicleForm.brand}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, brand: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{listingForm.transport_type === 'Van Rentals' ? t('ownerVanModelRequired') : t('ownerVehicleModelRequired')}</label>
                  <input
                    className="input"
                    placeholder={listingForm.transport_type === 'Van Rentals' ? 'e.g., KDH High Roof / Caravan' : 'e.g., Prius / Axio / Dio'}
                    value={vehicleForm.model}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('specYear')}</label>
                  <input
                    className="input"
                    placeholder="e.g., 2022"
                    maxLength={4}
                    value={vehicleForm.year}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, year: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>{t('ownerSeatingRequired')}</label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    className="input"
                    value={vehicleForm.seating_capacity}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, seating_capacity: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('ownerFuelTypeRequired')}</label>
                  <select
                    className="select"
                    value={vehicleForm.fuel_type}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, fuel_type: e.target.value })}
                    required
                  >
                    {FUEL_TYPES.map((f) => (
                      <option key={f} value={f}>{tOption('fuel', f)}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>{t('ownerTransmissionRequired')}</label>
                  <select
                    className="select"
                    value={vehicleForm.transmission}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, transmission: e.target.value })}
                    required
                  >
                    {TRANSMISSION_TYPES.map((tr) => (
                      <option key={tr} value={tr}>{tOption('transmission', tr)}</option>
                    ))}
                  </select>
                </div>
                {listingForm.transport_type !== 'Bike Rentals' && (
                  <div className="field">
                    <label>{t('specLuggage')}</label>
                    <input
                      className="input"
                      placeholder={listingForm.transport_type === 'Van Rentals' ? 'e.g., 10 large suitcases' : 'e.g., 3 suitcases'}
                      value={vehicleForm.luggage_capacity}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, luggage_capacity: e.target.value })}
                    />
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: '0.88rem' }}>
                {listingForm.transport_type !== 'Bike Rentals' && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(vehicleForm.air_conditioning)}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, air_conditioning: e.target.checked })}
                    />
                    {t('ownerAirConditioningLabel')}
                  </label>
                )}
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(vehicleForm.driver_included)}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driver_included: e.target.checked })}
                  />
                  {t('specDriverIncluded')}
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(vehicleForm.self_drive)}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, self_drive: e.target.checked })}
                  />
                  {t('ownerSelfDriveLabel')}
                </label>
              </div>
            </div>
          )}

          <div style={{ marginTop: 4, marginBottom: 12 }}>
            <LanguageFilterGroup
              languages={availableLanguages}
              selected={listingForm.language_ids || []}
              onChange={(nextCodes) => setListingForm({ ...listingForm, language_ids: nextCodes })}
              label={t('ownerSupportedLangsLabel')}
            />
          </div>

          <h3 style={{ margin: '4px 0 0', fontSize: '1rem' }}>{t('ownerLocationHeading')}</h3>
          <LocationCascader value={loc} onChange={setLoc} includeSpecificPlace={false} selectionMode="record" required />

          <div className="form-grid">
            <div className="field">
              <label>{t('ownerStreetAddressRequired')}</label>
              <input
                className="input"
                placeholder={t('ownerAddressPlaceholder')}
                value={listingForm.address}
                onChange={(e) => setListingForm({ ...listingForm, address: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('ownerFacilitiesLabel')}</label>
              <input
                className="input"
                value={listingForm.facilities}
                onChange={(e) => setListingForm({ ...listingForm, facilities: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>{t('ownerShortDescRequired')}</label>
            <input
              className="input"
              value={listingForm.short_description}
              onChange={(e) => setListingForm({ ...listingForm, short_description: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label>{t('ownerFullDescRequired')}</label>
            <textarea
              className="textarea"
              value={listingForm.description}
              onChange={(e) => setListingForm({ ...listingForm, description: e.target.value })}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('ownerContactPhoneRequired')}</label>
              <input
                className="input"
                value={listingForm.contact_phone}
                onChange={(e) => setListingForm({ ...listingForm, contact_phone: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('ownerContactEmailLabel')}</label>
              <input
                type="email"
                className="input"
                value={listingForm.contact_email}
                onChange={(e) => setListingForm({ ...listingForm, contact_email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t('ownerWhatsappRequired')}</label>
              <input
                className="input"
                value={listingForm.whatsapp_number}
                onChange={(e) => setListingForm({ ...listingForm, whatsapp_number: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('ownerWebsiteUrlLabel')}</label>
              <input
                className="input"
                placeholder={t('websiteUrlPlaceholder')}
                value={listingForm.website_url}
                onChange={(e) => setListingForm({ ...listingForm, website_url: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <UploadCloud size={15} /> {t('ownerUploadPhotosLabel')}
            </label>
            <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="input" onChange={handlePhotoUpload} />
            {listingForm.images.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--green-bright)', fontWeight: 600, marginBottom: 6 }}>
                  {t('ownerPhotoPreviewsLabel')} ({listingForm.images.length})
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {listingForm.images.map((u, idx) => (
                    <img key={u + idx} src={assetUrl(u)} alt={`${t('photoLabelPrefix')} ${idx + 1}`} style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={listingForm.bookable}
              onChange={(e) => setListingForm({ ...listingForm, bookable: e.target.checked })}
            />
            {t('ownerAllowBookableLabel')}
          </label>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            {editingListingId ? t('ownerSaveResubmitBtn') : t('ownerSubmitListingBtn')}
          </button>
        </form>
      )}

      {tab === 'bookings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('ownerBookingsHeading')}</h2>
          {bookings.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>{t('ownerNoBookings')}</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {bookings.map((b) => {
                const waUrl = buildWhatsAppUrl(
                  b.customer_whatsapp || b.customer_phone,
                  `Hello ${b.customer_name}, regarding your A to Z Tour Guide booking #${b.id} at "${b.listing_name}" (${b.check_in_date}).`
                );
                return (
                  <div key={b.id} style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <span className={`badge ${b.status === 'CONFIRMED' ? 'badge-green' : b.status === 'CANCELLED' ? 'badge-rose' : 'badge-amber'}`}>
                          {tStatus(b.status)}
                        </span>{' '}
                        <span className={`badge ${b.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                          {b.whatsapp_consent ? t('consentGrantedBadge') : t('noConsentBadge')}
                        </span>
                        <h3 style={{ margin: '8px 0 4px' }}>
                          #{b.id} • {b.listing_name}
                        </h3>
                        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          {t('customerLabel')} <strong>{b.customer_name}</strong> ({b.customer_email}) • {t('phoneLabel')}: {b.customer_phone || '—'}
                        </p>
                        <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          {t('datesLabel')} <strong>{b.check_in_date}{b.check_out_date ? ` → ${b.check_out_date}` : ''}</strong> • {t('guestsLabel')}: {b.guests} • {t('thTotal')}: <strong style={{ color: 'var(--green-bright)' }}>{tPrice(b.total_price_lkr)}</strong>
                        </p>
                        {b.notes && (
                          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {t('guestNotesLabel')} {b.notes}
                          </p>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                        {b.whatsapp_consent ? (
                          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                            <MessageCircle size={13} /> {t('whatsappCustomerBtn')}
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('useEmailPhoneOnly')}</span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                      <input
                        className="input"
                        style={{ maxWidth: 280 }}
                        placeholder={t('ownerNotesPlaceholder')}
                        value={bookingNotes[b.id] ?? b.owner_notes ?? ''}
                        onChange={(e) => setBookingNotes({ ...bookingNotes, [b.id]: e.target.value })}
                      />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleBookingStatus(b.id, 'CONFIRMED')}>
                        {t('confirmBtn')}
                      </button>
                      <button type="button" className="btn btn-amber btn-sm" onClick={() => handleBookingStatus(b.id, 'PENDING')}>
                        {t('markPendingBtn')}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleBookingStatus(b.id, 'CANCELLED')}>
                        {t('cancelBtn')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('ownerEnquiriesHeading')}</h2>
          {enquiries.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>{t('ownerNoEnquiries')}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('thCustomer')}</th>
                    <th>{t('thListing')}</th>
                    <th>{t('thMessage')}</th>
                    <th>{t('thPreferredDate')}</th>
                    <th>{t('thWhatsappConsent')}</th>
                    <th>{t('thStatus')}</th>
                    <th>{t('thActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((e) => {
                    const waUrl = buildWhatsAppUrl(
                      e.customer_whatsapp || e.customer_phone,
                      `Hello ${e.customer_name}, following up on your A to Z Tour Guide enquiry #${e.id} for "${e.listing_name}".`
                    );
                    return (
                      <tr key={e.id}>
                        <td>
                          <strong>{e.customer_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{e.customer_email}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{e.customer_whatsapp || e.customer_phone}</div>
                        </td>
                        <td>{e.listing_name}</td>
                        <td style={{ maxWidth: 280 }}>{e.message}</td>
                        <td>{e.preferred_date || t('flexibleDate')}</td>
                        <td>
                          <span className={`badge ${e.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                            {e.whatsapp_consent ? t('consentGrantedBadge') : t('noConsentBadge')}
                          </span>
                        </td>
                        <td><span className="badge badge-amber">{tStatus(e.status)}</span></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {e.whatsapp_consent ? (
                              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                                <MessageCircle size={13} /> {t('whatsappCustomerBtn')}
                              </a>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('useEmailPhoneOnly')}</span>
                            )}
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleEnquiryStatus(e.id, 'CONTACTED')}>
                                {t('contactedBtn')}
                              </button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleEnquiryStatus(e.id, 'RESOLVED')}>
                                {t('resolveBtn')}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'ads' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('ownerAdsHeading')}</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('thType')}</th>
                  <th>{t('thTitle')}</th>
                  <th>{t('thLinkedListing')}</th>
                  <th>{t('thTarget')}</th>
                  <th>{t('thStatus')}</th>
                  <th>{t('thAdminNotes')}</th>
                </tr>
              </thead>
              <tbody>
                {ads.map((a) => (
                  <tr key={a.id}>
                    <td><span className="badge badge-green">{tAdType(a.ad_type)}</span></td>
                    <td><strong>{a.title}</strong></td>
                    <td>{a.listing_name || t('generalCampaign')}</td>
                    <td>{a.target_province ? tProvince(a.target_province) : t('allProvinces')} {a.target_category ? `• ${tCat(a.target_category)?.label || a.target_category}` : ''}</td>
                    <td><span className={`badge ${statusBadge(a.status)}`}>{tStatus(a.status)}</span></td>
                    <td>{a.admin_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'request-ad' && (
        <form onSubmit={handleCreateAd} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>{t('ownerRequestAdHeading')}</h2>
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            {t('ownerAdPendingNote')}
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('adTypeRequired')}</label>
              <select
                className="select"
                value={adForm.ad_type}
                onChange={(e) => setAdForm({ ...adForm, ad_type: e.target.value })}
              >
                {ADVERTISEMENT_TYPES.map((at) => (
                  <option key={at} value={at}>{tAdType(at)}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t('linkedListingOptional')}</label>
              <select
                className="select"
                value={adForm.listing_id}
                onChange={(e) => setAdForm({ ...adForm, listing_id: e.target.value })}
              >
                <option value="">{t('generalBrandCampaign')}</option>
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({tStatus(l.status)})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t('targetCategoryLabel')}</label>
              <select
                className="select"
                value={adForm.target_category}
                onChange={(e) => setAdForm({ ...adForm, target_category: e.target.value })}
              >
                <option value="hotels">{tCat('hotels')?.label}</option>
                <option value="restaurants">{tCat('restaurants')?.label}</option>
                <option value="things-to-do">{tCat('things-to-do')?.label}</option>
                <option value="attractions">{tCat('attractions')?.label}</option>
                <option value="transport">{tCat('transport')?.label}</option>
                <option value="tours">{tCat('tours')?.label}</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {t('targetLocationLabel')}
            </label>
            <LocationCascader value={adLoc} onChange={setAdLoc} includeSpecificPlace={false} showDsAndTown={false} compact />
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('campaignTitleRequired')}</label>
              <input
                className="input"
                value={adForm.title}
                onChange={(e) => setAdForm({ ...adForm, title: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('discountTextLabel')}</label>
              <input
                className="input"
                placeholder="e.g., 20% OFF Early Bird"
                value={adForm.discount_text}
                onChange={(e) => setAdForm({ ...adForm, discount_text: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t('startDateLabel')}</label>
              <input
                type="date"
                className="input"
                value={adForm.start_date}
                onChange={(e) => setAdForm({ ...adForm, start_date: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t('endDateLabel')}</label>
              <input
                type="date"
                className="input"
                value={adForm.end_date}
                onChange={(e) => setAdForm({ ...adForm, end_date: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>{t('promotionDescRequired')}</label>
            <textarea
              className="textarea"
              value={adForm.description}
              onChange={(e) => setAdForm({ ...adForm, description: e.target.value })}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            {t('submitAdBtn')}
          </button>
        </form>
      )}

      {tab === 'shop' && (
        <form onSubmit={handleSaveShop} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0 }}>{shop ? `${t('ownerMyShopPrefix')}${shop.id}` : t('ownerCreateShopTitle')}</h2>
              {shop && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6, alignItems: 'center' }}>
                  <span className={`badge ${statusBadge(shop.status)}`}>{tStatus(shop.status)}</span>
                  {shop.status === 'APPROVED' && (
                    <Link to={`/marketplace/shop/${shop.id}`} style={{ color: 'var(--green-bright)', fontSize: '0.84rem', textDecoration: 'underline' }}>
                      {t('ownerViewPublicStorefront')}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            {t('ownerShopPendingNote')}
            {shop?.admin_notes ? <div style={{ marginTop: 6 }}><strong>{t('thAdminNotes')}:</strong> {shop.admin_notes}</div> : null}
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('ownerShopNameRequired')}</label>
              <input className="input" value={shopForm.name} onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>{t('ownerShopCategoryLabel')}</label>
              <select className="select" value={shopForm.category} onChange={(e) => setShopForm({ ...shopForm, category: e.target.value })}>
                {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{tProductCategory(c)}</option>)}
                <option value="General Marketplace">{tProductCategory('General Marketplace')}</option>
              </select>
            </div>
            <div className="field field-wide">
              <label>{t('ownerTaglineLabel')}</label>
              <input className="input" placeholder="e.g., Authentic Ceylon Teas & Artisanal Gifts" value={shopForm.tagline} onChange={(e) => setShopForm({ ...shopForm, tagline: e.target.value })} />
            </div>
          </div>

          <div className="field">
            <label>{t('ownerShopDescRequired')}</label>
            <textarea className="textarea" value={shopForm.description} onChange={(e) => setShopForm({ ...shopForm, description: e.target.value })} required />
          </div>

          <h3 style={{ margin: '4px 0 0', fontSize: '1rem' }}>{t('ownerShopLocationHeading')}</h3>
          <LocationCascader value={shopLoc} onChange={setShopLoc} includeSpecificPlace={false} selectionMode="town" />

          <div className="form-grid">
            <div className="field">
              <label>{t('ownerStreetAddressLabel')}</label>
              <input className="input" value={shopForm.address} onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })} />
            </div>
            <div className="field">
              <label>{t('ownerWhatsappRequired')}</label>
              <input className="input" placeholder="+94771234567" value={shopForm.whatsapp_number} onChange={(e) => setShopForm({ ...shopForm, whatsapp_number: e.target.value })} required />
            </div>
            <div className="field">
              <label>{t('phoneLabel')}</label>
              <input className="input" value={shopForm.contact_phone} onChange={(e) => setShopForm({ ...shopForm, contact_phone: e.target.value })} />
            </div>
            <div className="field">
              <label>{t('ownerContactEmailLabel')}</label>
              <input type="email" className="input" value={shopForm.contact_email} onChange={(e) => setShopForm({ ...shopForm, contact_email: e.target.value })} />
            </div>
            <div className="field">
              <label>{t('websiteLabel')}</label>
              <input className="input" placeholder="https://www.yourshop.lk" value={shopForm.website_url} onChange={(e) => setShopForm({ ...shopForm, website_url: e.target.value })} />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label><UploadCloud size={14} style={{ verticalAlign: 'middle' }} /> {t('ownerShopLogoLabel')}</label>
              <input type="file" accept="image/*" className="input" onChange={(e) => handleShopImageUpload('logo_image', e)} />
              {shopForm.logo_image && (
                <img src={assetUrl(shopForm.logo_image)} alt={t('ownerShopLogoLabel')} style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10, marginTop: 6 }} />
              )}
            </div>
            <div className="field">
              <label><UploadCloud size={14} style={{ verticalAlign: 'middle' }} /> {t('ownerShopBannerLabel')}</label>
              <input type="file" accept="image/*" className="input" onChange={(e) => handleShopImageUpload('banner_image', e)} />
              {shopForm.banner_image && (
                <img src={assetUrl(shopForm.banner_image)} alt={t('ownerShopBannerLabel')} style={{ width: 160, height: 84, objectFit: 'cover', borderRadius: 10, marginTop: 6 }} />
              )}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            {shop ? t('ownerSaveResubmitShopBtn') : t('ownerCreateShopBtn')}
          </button>
        </form>
      )}

      {tab === 'products' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {!shop ? (
            <div className="panel">
              <h2 style={{ marginTop: 0 }}>{t('ownerCreateShopFirstTitle')}</h2>
              <p style={{ color: 'var(--text-muted)' }}>
                {t('ownerCreateShopFirstDesc')}
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => switchTab('shop')}>
                <Store size={14} /> {t('ownerGoToMyShopBtn')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateOrUpdateProduct} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ margin: 0 }}>
                  {editingProductId ? `${t('ownerEditResubmitProductPrefix')}${editingProductId}` : `${t('ownerAddProductPrefix')} "${shop.name}"`}
                </h2>
                {editingProductId && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetProductForm}>
                    {t('cancelEditBtn')}
                  </button>
                )}
              </div>

              <div className="alert alert-info" style={{ marginBottom: 0 }}>
                {t('ownerProductPendingNote')}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>{t('ownerProductNameRequired')}</label>
                  <input className="input" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label>{t('marketCategoryLabel')} *</label>
                  <select className="select" value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>
                    {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{tProductCategory(c)}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>{t('ownerPriceLabel')} *</label>
                  <input type="number" min={0} className="input" value={productForm.price_lkr} onChange={(e) => setProductForm({ ...productForm, price_lkr: Number(e.target.value) })} required />
                </div>
                <div className="field">
                  <label>{t('ownerPriceUnitLabel')}</label>
                  <input className="input" placeholder="per item / per pack / per kg" value={productForm.price_unit} onChange={(e) => setProductForm({ ...productForm, price_unit: e.target.value })} />
                </div>
                <div className="field">
                  <label>{t('quantityAvailable')} *</label>
                  <input type="number" min={0} className="input" value={productForm.quantity} onChange={(e) => setProductForm({ ...productForm, quantity: Number(e.target.value) })} required />
                </div>
                <div className="field">
                  <label>{t('availability')} *</label>
                  <select className="select" value={productForm.availability} onChange={(e) => setProductForm({ ...productForm, availability: e.target.value })}>
                    {PRODUCT_AVAILABILITY.map((a) => <option key={a} value={a}>{tStatus(a)}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>{t('ownerWhatsappRequired')}</label>
                  <input className="input" value={productForm.whatsapp_number} onChange={(e) => setProductForm({ ...productForm, whatsapp_number: e.target.value })} required />
                </div>
                <div className="field">
                  <label>{t('ownerDeliveryPickupLabel')}</label>
                  <input className="input" value={productForm.pickup_or_delivery} onChange={(e) => setProductForm({ ...productForm, pickup_or_delivery: e.target.value })} />
                </div>
              </div>

              <div className="field">
                <label>{t('ownerShortDescOptionalLabel')}</label>
                <input className="input" value={productForm.short_description} onChange={(e) => setProductForm({ ...productForm, short_description: e.target.value })} />
              </div>
              <div className="field">
                <label>{t('ownerFullProductDescRequired')}</label>
                <textarea className="textarea" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} required />
              </div>

              <div className="field">
                <label><UploadCloud size={14} style={{ verticalAlign: 'middle' }} /> {t('ownerUploadProductImagesLabel')}</label>
                <input type="file" multiple accept="image/*" className="input" onChange={handleProductPhotoUpload} />
                {productForm.images.length > 0 && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                    {productForm.images.map((u, idx) => (
                      <img key={u + idx} src={assetUrl(u)} alt={t('thProduct')} style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                {editingProductId ? t('ownerSaveResubmitProductBtn') : t('ownerSubmitProductBtn')}
              </button>
            </form>
          )}

          <div className="panel">
            <h2 style={{ marginTop: 0 }}>{t('ownerSubmittedProductsHeading')} ({products.length})</h2>
            {products.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>{t('ownerNoProductsYet')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('thProduct')}</th>
                      <th>{t('thCategory')}</th>
                      <th>{t('thPrice')}</th>
                      <th>{t('thStock')}</th>
                      <th>{t('thStatus')}</th>
                      <th>{t('thAdminNotes')}</th>
                      <th>{t('thActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link to={`/marketplace/product/${p.id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                            {p.name}
                          </Link>
                        </td>
                        <td>{tProductCategory(p.category)}</td>
                        <td>{tPrice(p.price_lkr, p.price_unit)}</td>
                        <td>{p.quantity} ({tStatus(p.availability)})</td>
                        <td><span className={`badge ${statusBadge(p.status)}`}>{tStatus(p.status)}</span></td>
                        <td>{p.admin_notes || '—'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEditProduct(p)}>
                              <Pencil size={13} /> {t('ownerEditResubmitBtn')}
                            </button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteProduct(p.id)}>
                              <Trash2 size={13} /> {t('deleteBtn')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'marketplace-enquiries' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('ownerMarketEnquiriesHeading')} ({marketEnquiries.length})</h2>
          {marketEnquiries.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>{t('ownerNoMarketEnquiries')}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('thCustomer')}</th>
                    <th>{t('thProduct')}</th>
                    <th>{t('thQty')}</th>
                    <th>{t('thMessage')}</th>
                    <th>{t('thWhatsappConsent')}</th>
                    <th>{t('thStatus')}</th>
                    <th>{t('thActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {marketEnquiries.map((pe) => {
                    const waAllowed = Boolean(pe.whatsapp_consent && pe.customer_whatsapp);
                    const waUrl = waAllowed
                      ? buildWhatsAppUrl(
                          pe.customer_whatsapp,
                          `Hello ${pe.customer_name}, following up on your enquiry #${pe.id} for "${pe.product_name}" on A to Z Tour Guide Marketplace.`
                        )
                      : '';
                    return (
                      <tr key={pe.id}>
                        <td>
                          <strong>{pe.customer_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pe.customer_email}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {pe.customer_phone} {waAllowed ? `• ${t('whatsapp')}: ${pe.customer_whatsapp}` : ''}
                          </div>
                        </td>
                        <td>
                          <strong>{pe.product_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{tPrice(pe.price_lkr)}</div>
                        </td>
                        <td>{pe.quantity_requested}</td>
                        <td style={{ maxWidth: 260 }}>{pe.message}</td>
                        <td>
                          <span className={`badge ${pe.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                            {pe.whatsapp_consent ? t('consentGrantedBadge') : t('noConsentBadge')}
                          </span>
                        </td>
                        <td><span className="badge badge-amber">{tStatus(pe.status)}</span></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {waAllowed ? (
                              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                                <MessageCircle size={13} /> {t('whatsappCustomerBtn')}
                              </a>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('useEmailPhoneOnly')}</span>
                            )}
                            <input
                              className="input"
                              style={{ minWidth: 160, padding: '6px 8px', fontSize: '0.8rem' }}
                              placeholder={t('sellerNotePlaceholder')}
                              value={sellerEnqNotes[pe.id] ?? pe.seller_notes ?? ''}
                              onChange={(e) => setSellerEnqNotes({ ...sellerEnqNotes, [pe.id]: e.target.value })}
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleMarketEnquiryStatus(pe.id, 'CONTACTED')}>
                                {t('contactedBtn')}
                              </button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleMarketEnquiryStatus(pe.id, 'RESOLVED')}>
                                {t('resolveBtn')}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h2 style={{ margin: 0 }}>{t('ownerProfilePhotosHeading')}</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {t('ownerProfilePhotosDesc')}
            </p>
          </div>

          {!ownerProfile ? (
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              {user.role === 'admin'
                ? t('ownerNoProfileAdminNote')
                : t('ownerNoProfileOwnerNote')}
            </div>
          ) : (
            <div style={{ padding: 16, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12, fontSize: '0.9rem' }}>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('thBusinessName')}</div>
                <strong>{ownerProfile.business_name || '—'}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('authBusinessTypeRequired')}</div>
                <strong>{ownerProfile.business_type ? tBusinessType(ownerProfile.business_type) : '—'}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('thLocation')}</div>
                <strong>
                  {[ownerProfile.province ? tProvince(ownerProfile.province) : '', ownerProfile.district ? tDistrict(ownerProfile.district) : '', ownerProfile.ds_division ? tDsDivision(ownerProfile.ds_division) : '', ownerProfile.gn_division ? tGsDivision(ownerProfile.gn_division) : '', ownerProfile.town].filter(Boolean).join(' → ') || '—'}
                </strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('addressLabel')}</div>
                <span>{ownerProfile.address || '—'}</span>
              </div>
              {(ownerProfile.latitude !== null || ownerProfile.google_maps_url) && (() => {
                const mapHref = buildGoogleMapsPlaceUrl(
                  ownerProfile.latitude,
                  ownerProfile.longitude,
                  ownerProfile.google_maps_url
                );
                if (!mapHref && ownerProfile.latitude === null) return null;
                return (
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('businessMapsLocLabel')}</div>
                    {mapHref && (
                      <a href={mapHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', fontWeight: 600 }}>
                        {t('viewOnGoogleMaps')}
                      </a>
                    )}
                    {ownerProfile.latitude !== null && ownerProfile.longitude !== null && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {ownerProfile.latitude}, {ownerProfile.longitude}
                      </div>
                    )}
                  </div>
                );
              })()}
              {ownerProfile.business_description && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('authBusinessDescOptional')}</div>
                  <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>{ownerProfile.business_description}</p>
                </div>
              )}
            </div>
          )}

          {user.role === 'business_owner' && (
            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: '1.05rem', color: 'var(--green-bright)' }}>
                {t('ownerProfileSlotsTitle')}
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 14 }}>
                {[1, 2, 3].map((slot) => {
                  const photoUrl = ownerProfile?.[`profile_photo_${slot}`] || '';
                  const isVisible = ownerProfile?.profile_photos_visibility?.[`photo_${slot}`] === true;
                  const isUploading = uploadingProfileSlot === slot;
                  return (
                    <div
                      key={slot}
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{t('photoLabelPrefix')} {slot}</strong>
                        <span className={`badge ${isVisible ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.74rem' }}>
                          {isVisible ? t('ownerPhotoVisibleBadge') : t('ownerPhotoHiddenBadge')}
                        </span>
                      </div>

                      <div
                        style={{
                          height: 150,
                          borderRadius: 10,
                          overflow: 'hidden',
                          background: 'var(--media-bg)',
                          border: '1px dashed var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {photoUrl ? (
                          <img
                            src={assetUrl(photoUrl)}
                            alt={`${t('photoLabelPrefix')} ${slot}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{t('ownerNoPhotoUploaded')}</span>
                        )}
                      </div>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <span>{photoUrl ? `${t('ownerReplacePhotoPrefix')} ${slot}` : `${t('ownerUploadPhotoPrefix')} ${slot}`}</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="input"
                          style={{ padding: 6, fontSize: '0.78rem' }}
                          disabled={isUploading}
                          onChange={(e) => handleProfilePhotoUpload(slot, e)}
                        />
                      </label>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {isUploading
                          ? t('ownerUploadingText')
                          : t('ownerPhotoReplaceNote')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
