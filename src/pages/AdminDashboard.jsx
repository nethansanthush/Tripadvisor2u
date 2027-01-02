import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  AlertTriangle,
  MessageCircle,
  Server,
  Store,
  ShoppingBag,
  CalendarCheck,
  KeyRound,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import {
  apiRequest,
  assetUrl,
  buildWhatsAppUrl,
  formatLkr,
  invalidateTaxonomyCache,
  PRODUCT_CATEGORIES,
  PRODUCT_AVAILABILITY,
} from '../lib/api';
import { buildGoogleMapsPlaceUrl } from '../../shared/mapsLocation';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import { MainCategorySelect, SubCategorySelect, LanguageFilterGroup } from '../components/TaxonomyFilters';

function ListingVisibilityControls({ listing, onToggle }) {
  if (!listing) return null;
  const vis = listing.visibility && typeof listing.visibility === 'object' ? listing.visibility : {};
  const photoVis = vis.photos && typeof vis.photos === 'object' ? vis.photos : {};
  const images = Array.isArray(listing.images) ? listing.images : [];
  const hasVehicleSpecs =
    listing.category === 'transport' &&
    listing.vehicle_specs &&
    typeof listing.vehicle_specs === 'object' &&
    Object.keys(listing.vehicle_specs).length > 0;

  const fieldEntries = [
    listing.name ? { key: 'business_name', label: 'Business / Listing Name', preview: listing.name } : null,
    listing.owner_name ? { key: 'owner_name', label: 'Owner Name', preview: listing.owner_name } : null,
    listing.contact_phone ? { key: 'phone', label: 'Phone', preview: listing.contact_phone } : null,
    listing.whatsapp_number ? { key: 'whatsapp', label: 'WhatsApp', preview: listing.whatsapp_number } : null,
    listing.contact_email ? { key: 'email', label: 'Email', preview: listing.contact_email } : null,
    listing.website_url ? { key: 'website', label: 'Website', preview: listing.website_url } : null,
    (listing.description || listing.short_description)
      ? {
          key: 'description',
          label: 'Description',
          preview: String(listing.short_description || listing.description || '').slice(0, 75),
        }
      : null,
    listing.address ? { key: 'address', label: 'Address', preview: listing.address } : null,
    listing.province ? { key: 'province', label: 'Province', preview: listing.province } : null,
    listing.district ? { key: 'district', label: 'District', preview: listing.district } : null,
    listing.ds_division ? { key: 'ds_division', label: 'DS Division', preview: listing.ds_division } : null,
    listing.town ? { key: 'town', label: 'Town / Area', preview: listing.town } : null,
    hasVehicleSpecs
      ? {
          key: 'vehicle_info',
          label: 'Vehicle Information',
          preview: [listing.vehicle_specs.brand, listing.vehicle_specs.model, listing.vehicle_specs.year]
            .filter(Boolean)
            .join(' '),
        }
      : null,
  ].filter(Boolean);

  return (
    <div
      style={{
        marginTop: 12,
        padding: 14,
        borderRadius: 12,
        background: '#ffffff',
        border: '1px solid var(--border-strong)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <strong style={{ color: 'var(--green-bright)', fontSize: '0.9rem' }}>
          PUBLIC FIELD VISIBILITY CONTROLS (ADMIN ONLY)
        </strong>
        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          SHOW = Publicly Visible • HIDE = Hidden from Public API & Pages
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {fieldEntries.map((item) => {
          const isShown = vis[item.key] !== false;
          return (
            <div
              key={item.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ minWidth: 180, flex: '1 1 220px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{item.label}</div>
                {item.preview && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                    {item.preview}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className={`badge ${isShown ? 'badge-green' : 'badge-rose'}`} style={{ fontSize: '0.72rem' }}>
                  {isShown ? 'SHOW — Publicly Visible' : 'HIDE — Hidden Publicly'}
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${isShown ? 'btn-primary' : 'btn-secondary'}`}
                  aria-label={`Show ${item.label} publicly`}
                  aria-pressed={isShown}
                  onClick={() => onToggle(listing.id, { [item.key]: true })}
                >
                  <Eye size={13} /> SHOW
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!isShown ? 'btn-danger' : 'btn-secondary'}`}
                  aria-label={`Hide ${item.label} publicly`}
                  aria-pressed={!isShown}
                  onClick={() => onToggle(listing.id, { [item.key]: false })}
                >
                  <EyeOff size={13} /> HIDE
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {images.length > 0 && (
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--green-bright)', marginBottom: 8 }}>
            SUBMITTED PHOTOS — INDIVIDUAL SHOW / HIDE ({images.length})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
            {images.map((img, idx) => {
              const isPhotoShown = photoVis[String(idx)] !== false;
              return (
                <div
                  key={`${img}_${idx}`}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: 'var(--surface-subtle)',
                    border: `1px solid ${isPhotoShown ? 'var(--border-subtle)' : 'rgba(244, 63, 94, 0.45)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                    <strong>Photo {idx + 1}</strong>
                    <span className={`badge ${isPhotoShown ? 'badge-green' : 'badge-rose'}`} style={{ fontSize: '0.7rem' }}>
                      {isPhotoShown ? 'SHOW' : 'HIDE'}
                    </span>
                  </div>
                  <img
                    src={assetUrl(img)}
                    alt={`${listing.name} Photo ${idx + 1}`}
                    style={{
                      width: '100%',
                      height: 92,
                      objectFit: 'cover',
                      borderRadius: 8,
                      opacity: isPhotoShown ? 1 : 0.45,
                    }}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${isPhotoShown ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flex: 1 }}
                      aria-label={`Show Photo ${idx + 1} publicly`}
                      aria-pressed={isPhotoShown}
                      onClick={() => onToggle(listing.id, { photos: { [String(idx)]: true } })}
                    >
                      SHOW
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${!isPhotoShown ? 'btn-danger' : 'btn-secondary'}`}
                      style={{ flex: 1 }}
                      aria-label={`Hide Photo ${idx + 1} publicly`}
                      aria-pressed={!isPhotoShown}
                      onClick={() => onToggle(listing.id, { photos: { [String(idx)]: false } })}
                    >
                      HIDE
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [tab, setTab] = useState(searchParams.get('tab') || 'pending-listings');
  const [selectedListing, setSelectedListing] = useState(null);
  const [selectedAllListingId, setSelectedAllListingId] = useState(null);
  const [notesById, setNotesById] = useState({});
  const [featuredOrderByUser, setFeaturedOrderByUser] = useState({});
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Search & status filters
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState('ALL');
  const [shopSearch, setShopSearch] = useState('');
  const [shopStatusFilter, setShopStatusFilter] = useState('ALL');
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState('ALL');
  const [productCatFilter, setProductCatFilter] = useState('ALL');

  // Inline Admin Edit modals/panels
  const [editingShop, setEditingShop] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [issuedResetInfo, setIssuedResetInfo] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [productDeleteModal, setProductDeleteModal] = useState(null);
  const [cleanupSummary, setCleanupSummary] = useState(null);
  const [rejectedCustomers, setRejectedCustomers] = useState([]);
  const [notificationCleanupMode, setNotificationCleanupMode] = useState('read_or_old');
  const [cleanupModal, setCleanupModal] = useState(null);
  const [taxonomy, setTaxonomy] = useState({ main_categories: [], sub_categories: [], languages: [] });
  const [subCatFilterMain, setSubCatFilterMain] = useState('all');
  const [newSubCat, setNewSubCat] = useState({ main_category: 'tours', name: '', sort_order: 1 });
  const [editingSubCat, setEditingSubCat] = useState(null);
  const [newLang, setNewLang] = useState({ name: '', code: '', sort_order: 5 });
  const [editingLang, setEditingLang] = useState(null);
  const [editingListingMeta, setEditingListingMeta] = useState(null);
  const [sendingWaId, setSendingWaId] = useState(null);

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

  const loadAdmin = useCallback(async () => {
    try {
      const [overview, sys, cleanupRes, rejectedCustRes, taxRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/system/integrations'),
        apiRequest('/api/admin/cleanup/summary'),
        apiRequest('/api/admin/cleanup/rejected-customers'),
        apiRequest('/api/admin/taxonomy'),
      ]);
      setData(overview);
      setIntegrations(sys);
      setCleanupSummary(cleanupRes?.summary || null);
      setRejectedCustomers(rejectedCustRes?.customers || []);
      setTaxonomy(taxRes || { main_categories: [], sub_categories: [], languages: [] });
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdmin();
    }
  }, [user, loadAdmin]);

  if (authLoading) return <div className="container section"><div className="panel">Verifying admin credentials...</div></div>;

  if (!user || user.role !== 'admin') {
    return (
      <div className="container section" style={{ maxWidth: 620 }}>
        <div className="panel" style={{ borderColor: 'rgba(244, 63, 94, 0.45)' }}>
          <BrandLogo subtitle="Protected Admin Route" to="/" />
          <h1 style={{ marginTop: 16, color: '#be123c' }}>403 — Admin Access Restricted</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            {user
              ? `Signed in as "${user.email}" with role "${user.role}". Only Admin accounts can access Admin approvals, customer WhatsApp enquiries, and platform controls.`
              : 'You must be logged in as an Administrator to access /admin.'}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login?next=/admin" className="btn btn-primary btn-sm">Admin Login</Link>
            <Link to="/" className="btn btn-secondary btn-sm">Return Home</Link>
          </div>
        </div>
      </div>
    );
  }

  const updateListingStatus = async (id, status, extra = {}) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/listings/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`l_${id}`] ?? undefined, ...extra },
      });
      setFeedback(`Listing #${id} updated.`);
      setSelectedListing(null);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateListingVisibility = async (listingId, visibilityPatch) => {
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/api/admin/listings/${listingId}/visibility`, {
        method: 'PATCH',
        body: visibilityPatch,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              listings: (prev.listings || []).map((item) => (item.id === listingId ? res.listing : item)),
            }
          : prev
      );
      setSelectedListing((prev) => (prev?.id === listingId ? res.listing : prev));
      setFeedback(`Updated public visibility settings for listing #${listingId}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const updateAdStatus = async (id, status) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/advertisements/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`a_${id}`] || '' },
      });
      setFeedback(`Advertisement #${id} updated to ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateEnquiryStatus = async (id, status) => {
    setError('');
    try {
      await apiRequest(`/api/admin/enquiries/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateBookingStatus = async (id, status) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/bookings/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`b_${id}`] ?? undefined },
      });
      setFeedback(`Booking #${id} updated to ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateUserStatus = async (id, status) => {
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: { status, approval_notes: notesById[`u_${id}`] || '' },
      });
      const wa = res.whatsapp_notification;
      let waSummary = '';
      if (wa) {
        if (wa.skipped) {
          waSummary = ' WhatsApp duplicate send prevented.';
        } else if (wa.sent) {
          waSummary = ' WhatsApp approval notification sent.';
        } else if (wa.status === 'pending') {
          waSummary = ' WhatsApp notification logged as pending (Cloud API not configured).';
        } else {
          waSummary = ` WhatsApp delivery failed (${wa.reason || 'error'}), but account approval succeeded.`;
        }
      }
      setFeedback(
        `Account "${res.user.email || res.user.phone || res.user.name}" updated to ${status} by ${user.name}.${waSummary}`
      );
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSendWhatsAppNotification = async (wn) => {
    setFeedback('');
    setError('');
    setSendingWaId(wn.id);
    try {
      const res = await apiRequest(`/api/admin/whatsapp-notifications/${wn.id}/send`, {
        method: 'POST',
      });
      const delivery = res.delivery || {};
      if (res.skipped || delivery.reason === 'duplicate_approval_prevented') {
        setFeedback(`WhatsApp approval message for "${wn.business_name || wn.owner_name}" was already sent.`);
      } else if (delivery.sent || res.notification?.status === 'sent') {
        setFeedback(
          `WhatsApp approval notification sent to ${res.notification?.normalized_phone || wn.recipient_phone}.`
        );
      } else if (res.notification?.status === 'pending') {
        setFeedback(
          'WhatsApp Cloud API is not configured on this server (status stays pending). Configure WHATSAPP_CLOUD_API_TOKEN & WHATSAPP_PHONE_NUMBER_ID or use Open WhatsApp.'
        );
      } else {
        setError(
          `WhatsApp delivery failed (${delivery.reason || res.notification?.error_reason || 'delivery error'}).`
        );
      }
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingWaId(null);
    }
  };

  const toggleOwnerProfilePhotoVisibility = async (userId, patch) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/users/${userId}/profile-photos/visibility`, {
        method: 'PATCH',
        body: patch,
      });
      setFeedback(`Business Profile Photo visibility updated for Owner #${userId}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateOwnerFeaturedProfile = async (userId, payload, successMessage) => {
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/api/admin/users/${userId}/owner-profile/featured`, {
        method: 'PATCH',
        body: payload,
      });
      setFeaturedOrderByUser((prev) => ({
        ...prev,
        [userId]: String(res.owner_profile?.featured_order ?? 0),
      }));
      setFeedback(successMessage || `Featured status updated for Owner #${userId}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const issuePasswordResetToken = async (targetUser) => {
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/api/admin/users/${targetUser.id}/reset-token`, { method: 'POST' });
      setIssuedResetInfo(res);
      setFeedback(`One-time password reset token issued for ${targetUser.email || targetUser.phone || targetUser.name} (valid ${res.expiresInMinutes} mins).`);
    } catch (err) {
      setError(err.message);
    }
  };

  const openPermanentDeleteModal = async (targetUser) => {
    setFeedback('');
    setError('');
    setDeleteModal({
      user: targetUser,
      loading: true,
      preview: null,
      previewError: '',
      confirmEmail: '',
      confirmPhrase: '',
      submitting: false,
      submitError: '',
    });
    try {
      const res = await apiRequest(`/api/admin/users/${targetUser.id}/delete-preview`);
      setDeleteModal((prev) =>
        prev && prev.user.id === targetUser.id
          ? { ...prev, loading: false, preview: res }
          : prev
      );
    } catch (err) {
      setDeleteModal((prev) =>
        prev && prev.user.id === targetUser.id
          ? { ...prev, loading: false, previewError: err.message }
          : prev
      );
    }
  };

  const handleConfirmPermanentDelete = async (e) => {
    e.preventDefault();
    if (!deleteModal || deleteModal.submitting) return;
    setDeleteModal((prev) => ({ ...prev, submitting: true, submitError: '' }));
    try {
      const target = deleteModal.user;
      const res = await apiRequest(`/api/admin/users/${target.id}/permanent`, {
        method: 'DELETE',
        body: {
          confirm_email: deleteModal.confirmEmail,
          confirm_phrase: deleteModal.confirmPhrase,
        },
      });
      setDeleteModal(null);
      setFeedback(
        `Permanently deleted Business Owner "${target.name}" (#${target.id}). Removed ${res.summary?.listings || 0} listing(s), ${res.summary?.shops || 0} shop(s), ${res.summary?.products || 0} product(s), ${res.summary?.advertisements || 0} ad(s), and ${res.summary?.unlinked_files || 0} uploaded file(s).`
      );
      await loadAdmin();
    } catch (err) {
      setDeleteModal((prev) => (prev ? { ...prev, submitting: false, submitError: err.message } : prev));
    }
  };

  const updateShopStatus = async (id, status, extra = {}) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/shops/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`s_${id}`] ?? undefined, ...extra },
      });
      setFeedback(`Shop #${id} updated to ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveShopEdit = async (e) => {
    e.preventDefault();
    if (!editingShop) return;
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/shops/${editingShop.id}`, {
        method: 'PATCH',
        body: editingShop,
      });
      setFeedback(`Shop "${editingShop.name}" updated.`);
      setEditingShop(null);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateProductStatus = async (id, status, extra = {}) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/products/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`p_${id}`] ?? undefined, ...extra },
      });
      setFeedback(`Product #${id} updated to ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProductEdit = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/products/${editingProduct.id}`, {
        method: 'PATCH',
        body: editingProduct,
      });
      setFeedback(`Product "${editingProduct.name}" updated.`);
      setEditingProduct(null);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const openProductDeleteModal = (product) => {
    setFeedback('');
    setError('');
    setProductDeleteModal({
      product,
      confirmPhrase: '',
      submitting: false,
      submitError: '',
    });
  };

  const handleConfirmProductDelete = async (e) => {
    e.preventDefault();
    if (!productDeleteModal || productDeleteModal.submitting) return;
    setProductDeleteModal((prev) => ({ ...prev, submitting: true, submitError: '' }));
    try {
      const target = productDeleteModal.product;
      const res = await apiRequest(`/api/admin/products/${target.id}`, {
        method: 'DELETE',
        body: { confirm_phrase: productDeleteModal.confirmPhrase },
      });
      setProductDeleteModal(null);
      setFeedback(
        `Product "${target.name}" (#${target.id}) deleted. Unlinked ${res.summary?.unlinked_files || 0} uploaded file(s).`
      );
      if (editingProduct?.id === target.id) setEditingProduct(null);
      await loadAdmin();
    } catch (err) {
      setProductDeleteModal((prev) => (prev ? { ...prev, submitting: false, submitError: err.message } : prev));
    }
  };

  const openCleanupModal = async ({ kind, title, previewUrl, deleteUrl, extraBody = {} }) => {
    setFeedback('');
    setError('');
    const modalKey = `${kind}:${deleteUrl}`;
    setCleanupModal({
      modalKey,
      kind,
      title,
      deleteUrl,
      extraBody,
      loading: true,
      preview: null,
      previewError: '',
      confirmPhrase: '',
      submitting: false,
      submitError: '',
    });
    try {
      const preview = await apiRequest(previewUrl);
      setCleanupModal((prev) =>
        prev && prev.modalKey === modalKey ? { ...prev, loading: false, preview } : prev
      );
    } catch (err) {
      setCleanupModal((prev) =>
        prev && prev.modalKey === modalKey ? { ...prev, loading: false, previewError: err.message } : prev
      );
    }
  };

  const handleConfirmCleanup = async (e) => {
    e.preventDefault();
    if (!cleanupModal || cleanupModal.submitting) return;
    setCleanupModal((prev) => ({ ...prev, submitting: true, submitError: '' }));
    try {
      const res = await apiRequest(cleanupModal.deleteUrl, {
        method: 'DELETE',
        body: {
          ...cleanupModal.extraBody,
          confirm_phrase: cleanupModal.confirmPhrase,
        },
      });
      const kind = cleanupModal.kind;
      setCleanupModal(null);
      if (kind === 'orphaned-uploads') {
        setFeedback(
          `Purged ${res.summary?.deleted_count || 0} orphaned upload(s) (${((res.summary?.total_size_bytes || 0) / 1024).toFixed(1)} KB).`
        );
      } else if (kind === 'password-reset-tokens') {
        setFeedback(`Purged ${res.summary?.deleted_count || 0} expired/used password reset token(s).`);
      } else if (kind === 'notifications') {
        setFeedback(
          `Pruned ${res.summary?.deleted_count || 0} notification(s) across ${res.summary?.affected_users_count || 0} user(s).`
        );
      } else if (kind === 'enquiry') {
        setFeedback(`Enquiry #${res.id} deleted permanently.`);
      } else if (kind === 'product-enquiry') {
        setFeedback(`Product Enquiry #${res.id} deleted permanently.`);
      } else if (kind === 'advertisement') {
        const extraFlagNote = res.listing_flag_report?.has_listing ? ` ${res.listing_flag_report.note}` : '';
        setFeedback(
          `Advertisement #${res.id} deleted (unlinked files: ${res.summary?.unlinked_files || 0}).${extraFlagNote}`
        );
      } else if (kind === 'rejected-customer') {
        setFeedback(
          `Rejected Customer #${res.deletedCustomerId} permanently deleted (cascaded ${res.summary?.favorite_count || 0} favorite(s), ${res.summary?.notification_count || 0} notification(s)).`
        );
      }
      await loadAdmin();
    } catch (err) {
      setCleanupModal((prev) => (prev ? { ...prev, submitting: false, submitError: err.message } : prev));
    }
  };

  const updateMarketEnquiryStatus = async (id, status) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/marketplace-enquiries/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`pe_${id}`] ?? undefined },
      });
      setFeedback(`Marketplace enquiry #${id} marked ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleReviewVisibility = async (review) => {
    setFeedback('');
    setError('');
    try {
      await apiRequest(`/api/admin/reviews/${review.id}/visibility`, {
        method: 'PATCH',
        body: { is_hidden: !review.is_hidden },
      });
      setFeedback(`Review #${review.id} ${review.is_hidden ? 'restored' : 'hidden'}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingListings = (data?.listings || []).filter((l) => l.status === 'PENDING' || l.status === 'CHANGES_REQUESTED');
  const pendingAds = (data?.advertisements || []).filter((a) => a.status === 'PENDING' || a.status === 'CHANGES_REQUESTED');
  const pendingUsers = (data?.users || []).filter((u) => u.status === 'PENDING');
  const pendingShops = (data?.shops || []).filter((s) => s.status === 'PENDING' || s.status === 'CHANGES_REQUESTED');
  const pendingProducts = (data?.products || []).filter((p) => p.status === 'PENDING' || p.status === 'CHANGES_REQUESTED');

  const filteredUsers = (data?.users || []).filter((u) => {
    if (userStatusFilter !== 'ALL' && u.status !== userStatusFilter) return false;
    if (!userSearch.trim()) return true;
    const needle = userSearch.trim().toLowerCase();
    const bp = u.owner_profile;
    return (
      (u.name || '').toLowerCase().includes(needle) ||
      (u.email || '').toLowerCase().includes(needle) ||
      (u.phone || '').toLowerCase().includes(needle) ||
      (u.role || '').toLowerCase().includes(needle) ||
      (bp?.business_name || '').toLowerCase().includes(needle) ||
      (bp?.business_type || '').toLowerCase().includes(needle) ||
      (bp?.registration_number || '').toLowerCase().includes(needle) ||
      (bp?.district || '').toLowerCase().includes(needle) ||
      (bp?.town || '').toLowerCase().includes(needle)
    );
  });

  const filteredListings = (data?.listings || []).filter((l) => {
    if (listingStatusFilter !== 'ALL' && l.status !== listingStatusFilter) return false;
    if (!listingSearch.trim()) return true;
    const needle = listingSearch.trim().toLowerCase();
    return (
      l.name.toLowerCase().includes(needle) ||
      l.category.toLowerCase().includes(needle) ||
      (l.sub_category || '').toLowerCase().includes(needle) ||
      (l.gn_division?.name || '').toLowerCase().includes(needle) ||
      l.town.toLowerCase().includes(needle) ||
      l.district.toLowerCase().includes(needle)
    );
  });

  const filteredShops = (data?.shops || []).filter((s) => {
    if (shopStatusFilter !== 'ALL' && s.status !== shopStatusFilter) return false;
    if (!shopSearch.trim()) return true;
    const needle = shopSearch.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(needle) ||
      (s.owner_name || '').toLowerCase().includes(needle) ||
      (s.district || '').toLowerCase().includes(needle) ||
      (s.province || '').toLowerCase().includes(needle)
    );
  });

  const filteredProducts = (data?.products || []).filter((p) => {
    if (productStatusFilter !== 'ALL' && p.status !== productStatusFilter) return false;
    if (productCatFilter !== 'ALL' && p.category !== productCatFilter) return false;
    if (!productSearch.trim()) return true;
    const needle = productSearch.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(needle) ||
      (p.shop_name || '').toLowerCase().includes(needle) ||
      (p.owner_name || '').toLowerCase().includes(needle) ||
      (p.category || '').toLowerCase().includes(needle)
    );
  });

  const statusBadge = (status) => {
    if (status === 'APPROVED' || status === 'CONFIRMED') return 'badge-green';
    if (status === 'REJECTED' || status === 'CANCELLED') return 'badge-rose';
    return 'badge-amber';
  };

  const waStatusBadge = (status) => {
    if (status === 'sent') return 'badge-green';
    if (status === 'failed') return 'badge-rose';
    return 'badge-amber';
  };

  const whatsappNotifications = data?.whatsappNotifications || [];
  const pendingWhatsappCount = whatsappNotifications.filter((n) => n.status !== 'sent').length;
  const waCloudConfigured = data?.whatsappConfig?.cloudApiStatus === 'configured';

  const renderWhatsAppNotificationsSection = () => (
    <div className="panel" data-testid="admin-whatsapp-notifications" style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
        <div>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={19} color="#059669" /> WhatsApp &amp; System Notifications
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            Business approval WhatsApp log (`business_approved`). Account approval always succeeds even if Cloud API delivery is pending or fails.
          </p>
        </div>
        <span className={`badge ${waCloudConfigured ? 'badge-green' : 'badge-amber'}`}>
          {waCloudConfigured ? 'WhatsApp Cloud API: Configured' : 'WhatsApp Cloud API: Pending Setup'}
        </span>
      </div>

      {whatsappNotifications.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', margin: '10px 0 0' }}>
          No Business Owner approval WhatsApp notifications recorded yet. Approve a Business Owner account to generate one.
        </p>
      ) : (
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Date / Time</th>
                <th>Recipient</th>
                <th>Message</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {whatsappNotifications.map((wn) => {
                const isSending = sendingWaId === wn.id;
                const isSent = wn.status === 'sent';
                return (
                  <tr key={wn.id} data-testid={`whatsapp-notif-row-${wn.id}`}>
                    <td>
                      <code>{wn.event_key}</code>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: 4 }}>
                        {wn.business_name || wn.owner_name || `Owner #${wn.user_id}`}
                      </div>
                      {wn.owner_name && wn.business_name && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Owner: {wn.owner_name}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {wn.updated_at || wn.created_at}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                        {wn.recipient_phone || '—'}
                      </div>
                      {wn.normalized_phone ? (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          +{wn.normalized_phone}
                        </div>
                      ) : (
                        <span className="badge badge-rose" style={{ marginTop: 4 }}>Invalid number</span>
                      )}
                    </td>
                    <td>
                      <div
                        style={{
                          whiteSpace: 'pre-wrap',
                          fontSize: '0.8rem',
                          lineHeight: 1.45,
                          minWidth: 230,
                          maxWidth: 380,
                          color: 'var(--text-primary)',
                          background: 'var(--surface-subtle)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8,
                          padding: '8px 10px',
                        }}
                      >
                        {wn.message_preview}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${waStatusBadge(wn.status)}`} data-testid={`whatsapp-notif-status-${wn.id}`}>
                        {wn.status}
                      </span>
                      {wn.error_reason && wn.error_reason !== 'delivered' && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4, maxWidth: 160 }}>
                          {wn.error_reason}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                        <button
                          type="button"
                          className="btn btn-whatsapp btn-sm"
                          disabled={isSent || isSending}
                          onClick={() => handleSendWhatsAppNotification(wn)}
                          data-testid={`send-whatsapp-btn-${wn.id}`}
                        >
                          <MessageCircle size={13} />{' '}
                          {isSent ? 'Sent ✓' : isSending ? 'Sending...' : 'Send WhatsApp'}
                        </button>
                        {!isSent && wn.wa_deep_link && (
                          <a
                            href={wn.wa_deep_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            Open WhatsApp
                          </a>
                        )}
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
  );

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle="Admin Verification Portal" to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={22} color="#059669" /> Platform Admin Dashboard
            </h1>
            <p className="section-sub">
              Admin: <strong>{user.name}</strong> ({user.email}) • Call: {user.phone || '+94712336222'} • WhatsApp: {user.whatsapp || '+94775554515'}
            </p>
          </div>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 12, marginBottom: 20 }}>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Pending Users</div>
            <strong style={{ fontSize: '1.45rem', color: '#b45309' }}>{pendingUsers.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Pending Listings</div>
            <strong style={{ fontSize: '1.45rem', color: '#b45309' }}>{pendingListings.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Pending Ads</div>
            <strong style={{ fontSize: '1.45rem', color: '#b45309' }}>{pendingAds.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Pending Shops</div>
            <strong style={{ fontSize: '1.45rem', color: '#b45309' }}>{pendingShops.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Pending Products</div>
            <strong style={{ fontSize: '1.45rem', color: '#b45309' }}>{pendingProducts.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Saved Bookings</div>
            <strong style={{ fontSize: '1.45rem', color: '#059669' }}>{data.bookings.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Enquiries (All)</div>
            <strong style={{ fontSize: '1.45rem', color: '#059669' }}>
              {data.enquiries.length + (data.productEnquiries?.length || 0)}
            </strong>
          </div>
        </div>
      )}

      <div className="pill-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`pill-tab ${tab === 'users' ? 'active' : ''}`} onClick={() => switchTab('users')}>
          Users ({pendingUsers.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'whatsapp-notifications' ? 'active' : ''}`} onClick={() => switchTab('whatsapp-notifications')}>
          <MessageCircle size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> WhatsApp Notifications ({pendingWhatsappCount})
        </button>
        <button type="button" className={`pill-tab ${tab === 'pending-listings' ? 'active' : ''}`} onClick={() => switchTab('pending-listings')}>
          Listing Approvals ({pendingListings.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'ads' ? 'active' : ''}`} onClick={() => switchTab('ads')}>
          Ad Approvals ({pendingAds.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'shops' ? 'active' : ''}`} onClick={() => switchTab('shops')}>
          <Store size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Shops ({pendingShops.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'products' ? 'active' : ''}`} onClick={() => switchTab('products')}>
          <ShoppingBag size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Products ({pendingProducts.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'marketplace-enquiries' ? 'active' : ''}`} onClick={() => switchTab('marketplace-enquiries')}>
          Marketplace Enquiries ({data?.productEnquiries?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'bookings' ? 'active' : ''}`} onClick={() => switchTab('bookings')}>
          <CalendarCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Bookings ({data?.bookings?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'enquiries' ? 'active' : ''}`} onClick={() => switchTab('enquiries')}>
          Listing Enquiries ({data?.enquiries?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'all-listings' ? 'active' : ''}`} onClick={() => switchTab('all-listings')}>
          All Listings ({data?.listings?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'reviews' ? 'active' : ''}`} onClick={() => switchTab('reviews')}>
          Reviews ({data?.reviews?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'cleanup' ? 'active' : ''}`} onClick={() => switchTab('cleanup')}>
          <Trash2 size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Data Cleanup
        </button>
        <button type="button" className={`pill-tab ${tab === 'taxonomy' ? 'active' : ''}`} onClick={() => switchTab('taxonomy')}>
          Categories &amp; Languages
        </button>
        <button type="button" className={`pill-tab ${tab === 'integrations' ? 'active' : ''}`} onClick={() => switchTab('integrations')}>
          <Server size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> API & Integrations
        </button>
      </div>

      {tab === 'users' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Mandatory Registration Approvals & Account Recovery</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Every new Customer and Business Owner registration remains PENDING until approved here. Admins can also issue a one-time password reset token when requested.
          </p>

          {issuedResetInfo && (
            <div className="alert alert-info">
              <strong>One-Time Reset Token for {issuedResetInfo.user?.email || issuedResetInfo.user?.phone || issuedResetInfo.user?.name}:</strong>{' '}
              <code>{issuedResetInfo.resetToken}</code> (expires in {issuedResetInfo.expiresInMinutes} minutes). Share securely with the account holder.
            </div>
          )}

          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Search Users</label>
              <input className="input" placeholder="Search name, email, role..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
            </div>
            <div className="field">
              <label>Filter by Status</label>
              <select className="select" value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filteredUsers.map((u) => (
              <div key={u.id} style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <span className={`badge ${statusBadge(u.status)}`}>{u.status}</span>{' '}
                    <span className="badge badge-green">{u.role.replace('_', ' ')}</span>
                    <h3 style={{ margin: '8px 0 4px' }}>{u.name}</h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {u.email || 'No Email (Phone Account)'} • Phone: {u.phone || '—'} • WhatsApp: {u.whatsapp || '—'} • Registered: {u.created_at}
                    </p>
                    {u.owner_profile && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: 12,
                          borderRadius: 10,
                          background: '#ffffff',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <div style={{ color: 'var(--green-bright)', fontWeight: 700, marginBottom: 4 }}>
                          Business Owner Profile ({u.name})
                        </div>
                        <div>
                          <strong>Business Name:</strong> {u.owner_profile.business_name} •{' '}
                          <strong>Type:</strong> {u.owner_profile.business_type}
                          {u.owner_profile.registration_number
                            ? ` • Reg No: ${u.owner_profile.registration_number}`
                            : ''}
                        </div>
                        <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                          <strong>Location:</strong>{' '}
                          {[
                            u.owner_profile.province,
                            u.owner_profile.district,
                            u.owner_profile.ds_division,
                            u.owner_profile.gn_division
                              ? `${u.owner_profile.gn_division.name}${u.owner_profile.gn_division.gn_number ? ` (${u.owner_profile.gn_division.gn_number})` : ''}`
                              : '',
                            u.owner_profile.town,
                          ].filter(Boolean).join(' → ')}
                        </div>
                        <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                          <strong>Business Address:</strong> {u.owner_profile.address}
                        </div>
                        {(u.owner_profile.latitude !== null || u.owner_profile.google_maps_url) && (() => {
                          const mapHref = buildGoogleMapsPlaceUrl(
                            u.owner_profile.latitude,
                            u.owner_profile.longitude,
                            u.owner_profile.google_maps_url
                          );
                          if (!mapHref && u.owner_profile.latitude === null) return null;
                          return (
                            <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                              <strong>Map Location:</strong>{' '}
                              {u.owner_profile.latitude !== null && u.owner_profile.longitude !== null
                                ? `${u.owner_profile.latitude}, ${u.owner_profile.longitude} `
                                : ''}
                              {mapHref && (
                                <a href={mapHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', fontWeight: 600 }}>
                                  View on Google Maps
                                </a>
                              )}
                            </div>
                          );
                        })()}
                        {u.owner_profile.business_description && (
                          <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                            <strong>Description:</strong> {u.owner_profile.business_description}
                          </div>
                        )}
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                          <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--green-bright)', marginBottom: 8 }}>
                            Business Profile Photos (Admin Visibility Control)
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 10 }}>
                            {[1, 2, 3].map((slot) => {
                              const slotKey = `photo_${slot}`;
                              const photoUrl = u.owner_profile[`profile_photo_${slot}`] || '';
                              const isShown = u.owner_profile.profile_photos_visibility?.[slotKey] === true;
                              return (
                                <div
                                  key={slot}
                                  style={{
                                    padding: 10,
                                    borderRadius: 10,
                                    background: 'var(--surface-subtle)',
                                    border: `1px solid ${isShown ? 'var(--border-subtle)' : 'rgba(244, 63, 94, 0.4)'}`,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                                    <strong>Photo {slot}</strong>
                                    <span className={`badge ${isShown ? 'badge-green' : 'badge-rose'}`} style={{ fontSize: '0.7rem' }}>
                                      {isShown ? 'SHOW' : 'HIDE'}
                                    </span>
                                  </div>
                                  <div
                                    style={{
                                      height: 90,
                                      borderRadius: 8,
                                      overflow: 'hidden',
                                      background: 'var(--media-bg)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    {photoUrl ? (
                                      <img
                                        src={assetUrl(photoUrl)}
                                        alt={`${u.owner_profile.business_name} Profile Photo ${slot}`}
                                        style={{
                                          width: '100%',
                                          height: '100%',
                                          objectFit: 'cover',
                                          opacity: isShown ? 1 : 0.5,
                                        }}
                                      />
                                    ) : (
                                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>No photo uploaded</span>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', gap: 6 }}>
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${isShown ? 'btn-primary' : 'btn-secondary'}`}
                                      style={{ flex: 1 }}
                                      aria-label={`Show ${u.name} Photo ${slot} publicly`}
                                      aria-pressed={isShown}
                                      onClick={() => toggleOwnerProfilePhotoVisibility(u.id, { [slotKey]: true })}
                                    >
                                      <Eye size={13} /> SHOW
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${!isShown ? 'btn-danger' : 'btn-secondary'}`}
                                      style={{ flex: 1 }}
                                      aria-label={`Hide ${u.name} Photo ${slot} publicly`}
                                      aria-pressed={!isShown}
                                      onClick={() => toggleOwnerProfilePhotoVisibility(u.id, { [slotKey]: false })}
                                    >
                                      <EyeOff size={13} /> HIDE
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                    {u.role === 'business_owner' && (() => {
                      const isFeaturedOwner = Boolean(u.owner_profile?.is_featured);
                      const currentFeaturedOrder = Number(u.owner_profile?.featured_order ?? 0);
                      const draftOrder =
                        featuredOrderByUser[u.id] !== undefined
                          ? featuredOrderByUser[u.id]
                          : String(currentFeaturedOrder);
                      const displayOwnerLabel = u.owner_profile?.business_name || u.name;
                      return (
                        <div
                          style={{
                            marginTop: 10,
                            padding: 12,
                            borderRadius: 10,
                            background: '#ffffff',
                            border: '1px solid var(--border-subtle)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.82rem', color: 'var(--green-bright)' }}>
                              FEATURE STATUS:
                            </strong>
                            <span className={`badge ${isFeaturedOwner ? 'badge-green' : ''}`}>
                              {isFeaturedOwner ? 'FEATURED' : 'NOT FEATURED'}
                            </span>
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              Current Order: #{currentFeaturedOrder}
                            </span>
                            {!u.owner_profile && (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                • Legacy Business Owner (defaults applied if featured)
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {u.status === 'APPROVED' ? (
                              <>
                                <label
                                  htmlFor={`featured-order-${u.id}`}
                                  style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}
                                >
                                  Display Order:
                                </label>
                                <input
                                  id={`featured-order-${u.id}`}
                                  type="number"
                                  min="0"
                                  step="1"
                                  className="input"
                                  style={{ width: 82, padding: '5px 8px', fontSize: '0.84rem' }}
                                  value={draftOrder}
                                  onChange={(e) =>
                                    setFeaturedOrderByUser((prev) => ({ ...prev, [u.id]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() =>
                                    updateOwnerFeaturedProfile(
                                      u.id,
                                      { featured_order: Number(draftOrder) },
                                      `Display Order saved (#${Number(draftOrder)}) for "${displayOwnerLabel}".`
                                    )
                                  }
                                >
                                  Save Order
                                </button>
                                <button
                                  type="button"
                                  className={`btn btn-sm ${isFeaturedOwner ? 'btn-danger' : 'btn-primary'}`}
                                  onClick={() =>
                                    updateOwnerFeaturedProfile(
                                      u.id,
                                      { is_featured: !isFeaturedOwner },
                                      !isFeaturedOwner
                                        ? `Featured Business Owner "${displayOwnerLabel}" on Homepage.`
                                        : `Unfeatured Business Owner "${displayOwnerLabel}".`
                                    )
                                  }
                                >
                                  <Sparkles size={13} />{' '}
                                  {isFeaturedOwner ? 'Unfeature Profile' : 'Feature Profile'}
                                </button>
                              </>
                            ) : (
                              <>
                                {isFeaturedOwner && (
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() =>
                                      updateOwnerFeaturedProfile(
                                        u.id,
                                        { is_featured: false },
                                        `Unfeatured Business Owner "${displayOwnerLabel}".`
                                      )
                                    }
                                  >
                                    <Sparkles size={13} /> Unfeature Profile
                                  </button>
                                )}
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                  Approve Business Owner account to enable public Featuring.
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {u.approved_by && (
                      <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Reviewed by: {u.approved_by} {u.approval_notes ? `• Note: ${u.approval_notes}` : ''}
                      </p>
                    )}
                  </div>
                </div>
                {u.role !== 'admin' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 280 }}
                      placeholder="Approval / rejection note (optional)..."
                      value={notesById[`u_${u.id}`] || ''}
                      onChange={(e) => setNotesById({ ...notesById, [`u_${u.id}`]: e.target.value })}
                    />
                    {u.status !== 'APPROVED' && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => updateUserStatus(u.id, 'APPROVED')}>
                        <CheckCircle size={14} /> Approve Account
                      </button>
                    )}
                    {u.status !== 'REJECTED' && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => updateUserStatus(u.id, 'REJECTED')}>
                        <XCircle size={14} /> Reject Account
                      </button>
                    )}
                    {u.status === 'APPROVED' && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => issuePasswordResetToken(u)}>
                        <KeyRound size={14} /> Issue Reset Token
                      </button>
                    )}
                    {u.role === 'business_owner' && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        style={{ marginLeft: 'auto', border: '1px solid rgba(244, 63, 94, 0.7)' }}
                        onClick={() => openPermanentDeleteModal(u)}
                      >
                        <Trash2 size={14} /> Permanent Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          {renderWhatsAppNotificationsSection()}
        </div>
      )}

      {tab === 'whatsapp-notifications' && renderWhatsAppNotificationsSection()}

      {tab === 'pending-listings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Pending Business Submissions</h2>
          {pendingListings.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>All business listings have been reviewed.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {pendingListings.map((l) => (
                <div key={l.id} style={{ padding: 16, borderRadius: 14, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <span className="badge badge-amber">{l.status}</span>{' '}
                      <span className="badge badge-green">{l.sub_category || l.transport_type || l.category}</span>
                      <h3 style={{ margin: '8px 0 4px' }}>{l.name}</h3>
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Submitted by: {l.owner_name} ({l.owner_email}) • {l.gn_division?.name || l.town}, {l.ds_division}, {l.district}, {l.province}
                        {l.address ? ` • Address: ${l.address}` : ''} • Submitted: {l.created_at}
                      </p>
                      {Array.isArray(l.languages) && l.languages.length > 0 && (
                        <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          <strong>Languages:</strong> {l.languages.map((lg) => lg.name).join(', ')}
                        </p>
                      )}
                      {l.vehicle_specs && Object.keys(l.vehicle_specs).length > 0 && (
                        <div style={{ marginTop: 8, fontSize: '0.82rem', color: 'var(--green-bright)' }}>
                          <strong>Vehicle Specs:</strong>{' '}
                          {[
                            l.vehicle_specs.brand,
                            l.vehicle_specs.model,
                            l.vehicle_specs.year,
                            l.vehicle_specs.seating_capacity ? `${l.vehicle_specs.seating_capacity} seats` : '',
                            l.vehicle_specs.fuel_type,
                            l.vehicle_specs.transmission,
                            l.vehicle_specs.air_conditioning !== undefined
                              ? l.vehicle_specs.air_conditioning
                                ? 'A/C'
                                : 'Non-A/C'
                              : '',
                            l.vehicle_specs.driver_included !== undefined
                              ? l.vehicle_specs.driver_included
                                ? 'Driver Included'
                                : 'No Driver'
                              : '',
                            l.vehicle_specs.self_drive ? 'Self-Drive' : '',
                            l.vehicle_specs.luggage_capacity ? `Luggage: ${l.vehicle_specs.luggage_capacity}` : '',
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                      )}
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedListing(selectedListing?.id === l.id ? null : l)}>
                      {selectedListing?.id === l.id ? 'Hide Full Details' : 'Inspect Submission'}
                    </button>
                  </div>

                  {selectedListing?.id === l.id && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                      <p style={{ margin: '0 0 8px' }}>{l.description}</p>
                      <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                        Price: {formatLkr(l.price_lkr, l.price_unit)} • Phone: {l.contact_phone} • WhatsApp: {l.whatsapp_number}
                        {l.address ? ` • Address: ${l.address}` : ''}
                        {l.website_url ? (
                          <>
                            {' • Website: '}
                            <a href={l.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                              {l.website_url}
                            </a>
                          </>
                        ) : null}
                      </p>
                      {l.vehicle_specs && Object.keys(l.vehicle_specs).length > 0 && (
                        <div style={{ padding: 10, borderRadius: 10, background: '#ffffff', border: '1px solid var(--border-subtle)', marginBottom: 10, fontSize: '0.84rem' }}>
                          <strong style={{ color: 'var(--green-bright)' }}>
                            {l.transport_type === 'Van Rentals' ? 'Van Rental Specifications' : 'Vehicle Specifications'}
                          </strong>
                          <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
                            Brand: {l.vehicle_specs.brand || '—'} • Model: {l.vehicle_specs.model || '—'} • Year: {l.vehicle_specs.year || '—'} • Seats: {l.vehicle_specs.seating_capacity || '—'} • Fuel: {l.vehicle_specs.fuel_type || '—'} • Transmission: {l.vehicle_specs.transmission || '—'}
                            {l.vehicle_specs.air_conditioning !== undefined ? ` • A/C: ${l.vehicle_specs.air_conditioning ? 'Yes' : 'No'}` : ''}
                            {l.vehicle_specs.driver_included !== undefined ? ` • Driver Included: ${l.vehicle_specs.driver_included ? 'Yes' : 'No'}` : ''}
                            {l.vehicle_specs.self_drive !== undefined ? ` • Self-Drive: ${l.vehicle_specs.self_drive ? 'Yes' : 'No'}` : ''}
                            {l.vehicle_specs.luggage_capacity ? ` • Luggage: ${l.vehicle_specs.luggage_capacity}` : ''}
                          </div>
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                        {(l.images || []).map((img, idx) => (
                          <img key={img + idx} src={assetUrl(img)} alt={`${l.name} ${idx + 1}`} style={{ width: 120, height: 76, objectFit: 'cover', borderRadius: 8 }} />
                        ))}
                      </div>
                      <ListingVisibilityControls listing={l} onToggle={updateListingVisibility} />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 320 }}
                      placeholder="Admin review notes (optional)..."
                      value={notesById[`l_${l.id}`] || ''}
                      onChange={(e) => setNotesById({ ...notesById, [`l_${l.id}`]: e.target.value })}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => updateListingStatus(l.id, 'APPROVED')}>
                      <CheckCircle size={14} /> Approve (Publish)
                    </button>
                    <button type="button" className="btn btn-amber btn-sm" onClick={() => updateListingStatus(l.id, 'CHANGES_REQUESTED')}>
                      <AlertTriangle size={14} /> Request Changes
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateListingStatus(l.id, 'REJECTED')}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'ads' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Advertisement & Promotion Queue</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(data?.advertisements || []).map((a) => (
              <div key={a.id} style={{ padding: 16, borderRadius: 14, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <span className={`badge ${statusBadge(a.status)}`}>{a.status}</span>{' '}
                    <span className="badge badge-green">{a.ad_type}</span>
                    {a.discount_text && <span className="badge badge-amber" style={{ marginLeft: 6 }}>{a.discount_text}</span>}
                    <h3 style={{ margin: '8px 0 4px' }}>{a.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{a.description}</p>
                    <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Owner: {a.owner_name} • Target: {a.target_province || 'All'} {a.target_district ? `• ${a.target_district}` : ''} {a.target_category ? `• ${a.target_category}` : ''}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <input
                    className="input"
                    style={{ maxWidth: 280 }}
                    placeholder="Admin notes..."
                    value={notesById[`a_${a.id}`] || ''}
                    onChange={(e) => setNotesById({ ...notesById, [`a_${a.id}`]: e.target.value })}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => updateAdStatus(a.id, 'APPROVED')}>
                    <CheckCircle size={14} /> Approve Ad
                  </button>
                  <button type="button" className="btn btn-amber btn-sm" onClick={() => updateAdStatus(a.id, 'CHANGES_REQUESTED')}>
                    Request Changes
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => updateAdStatus(a.id, 'REJECTED')}>
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'shops' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Marketplace Shop Approvals & Management</h2>
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Search Shops</label>
              <input className="input" placeholder="Shop name, owner, district..." value={shopSearch} onChange={(e) => setShopSearch(e.target.value)} />
            </div>
            <div className="field">
              <label>Status Filter</label>
              <select className="select" value={shopStatusFilter} onChange={(e) => setShopStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
          </div>

          {editingShop && (
            <form onSubmit={handleSaveShopEdit} className="panel" style={{ marginBottom: 16, background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Edit Shop #{editingShop.id}</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingShop(null)}>Cancel</button>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Shop Name *</label>
                  <input className="input" value={editingShop.name} onChange={(e) => setEditingShop({ ...editingShop, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Category</label>
                  <input className="input" value={editingShop.category || ''} onChange={(e) => setEditingShop({ ...editingShop, category: e.target.value })} />
                </div>
                <div className="field">
                  <label>WhatsApp Number *</label>
                  <input className="input" value={editingShop.whatsapp_number} onChange={(e) => setEditingShop({ ...editingShop, whatsapp_number: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select className="select" value={editingShop.status} onChange={(e) => setEditingShop({ ...editingShop, status: e.target.value })}>
                    <option value="PENDING">PENDING</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Description *</label>
                <textarea className="textarea" value={editingShop.description} onChange={(e) => setEditingShop({ ...editingShop, description: e.target.value })} required />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
                <input type="checkbox" checked={Boolean(editingShop.is_featured)} onChange={(e) => setEditingShop({ ...editingShop, is_featured: e.target.checked })} />
                Featured Shop
              </label>
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Save Shop Changes</button>
            </form>
          )}

          {filteredShops.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No marketplace shops match those filters.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filteredShops.map((s) => (
                <div key={s.id} style={{ padding: 16, borderRadius: 14, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <span className={`badge ${statusBadge(s.status)}`}>{s.status}</span>{' '}
                      <span className="badge badge-green">{s.category}</span>{' '}
                      {s.is_featured && <span className="badge badge-amber">Featured</span>}
                      <h3 style={{ margin: '8px 0 4px' }}>{s.name}</h3>
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Owner: {s.owner_name} ({s.owner_email}) • Products: {s.product_count ?? 0} • WhatsApp: {s.whatsapp_number}
                      </p>
                      <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{s.description}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingShop({ ...s })}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateShopStatus(s.id, s.status, { is_featured: !s.is_featured })}
                      >
                        {s.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 300 }}
                      placeholder="Admin notes for seller..."
                      value={notesById[`s_${s.id}`] ?? s.admin_notes ?? ''}
                      onChange={(e) => setNotesById({ ...notesById, [`s_${s.id}`]: e.target.value })}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => updateShopStatus(s.id, 'APPROVED')}>
                      <CheckCircle size={14} /> Approve Shop
                    </button>
                    <button type="button" className="btn btn-amber btn-sm" onClick={() => updateShopStatus(s.id, 'CHANGES_REQUESTED')}>
                      <AlertTriangle size={14} /> Request Changes
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateShopStatus(s.id, 'REJECTED')}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Marketplace Product Approvals & Management</h2>
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Search Products</label>
              <input className="input" placeholder="Product name, shop, seller..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
            </div>
            <div className="field">
              <label>Status Filter</label>
              <select className="select" value={productStatusFilter} onChange={(e) => setProductStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
            <div className="field">
              <label>Category Filter</label>
              <select className="select" value={productCatFilter} onChange={(e) => setProductCatFilter(e.target.value)}>
                <option value="ALL">All Categories</option>
                {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {editingProduct && (
            <form onSubmit={handleSaveProductEdit} className="panel" style={{ marginBottom: 16, background: 'var(--surface-subtle)', borderColor: 'var(--border-strong)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Edit Product #{editingProduct.id}</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingProduct(null)}>Cancel</button>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Product Name *</label>
                  <input className="input" value={editingProduct.name} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Category *</label>
                  <select className="select" value={editingProduct.category} onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}>
                    {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Price (LKR)</label>
                  <input type="number" min={0} className="input" value={editingProduct.price_lkr} onChange={(e) => setEditingProduct({ ...editingProduct, price_lkr: Number(e.target.value) })} />
                </div>
                <div className="field">
                  <label>Quantity</label>
                  <input type="number" min={0} className="input" value={editingProduct.quantity} onChange={(e) => setEditingProduct({ ...editingProduct, quantity: Number(e.target.value) })} />
                </div>
                <div className="field">
                  <label>Availability</label>
                  <select className="select" value={editingProduct.availability} onChange={(e) => setEditingProduct({ ...editingProduct, availability: e.target.value })}>
                    {PRODUCT_AVAILABILITY.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Status</label>
                  <select className="select" value={editingProduct.status} onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value })}>
                    <option value="PENDING">PENDING</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Description *</label>
                <textarea className="textarea" value={editingProduct.description} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} required />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
                <input type="checkbox" checked={Boolean(editingProduct.is_featured)} onChange={(e) => setEditingProduct({ ...editingProduct, is_featured: e.target.checked })} />
                Featured Product
              </label>
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Save Product Changes</button>
            </form>
          )}

          {filteredProducts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No marketplace products match those filters.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filteredProducts.map((p) => (
                <div key={p.id} style={{ padding: 16, borderRadius: 14, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <span className={`badge ${statusBadge(p.status)}`}>{p.status}</span>{' '}
                      <span className="badge badge-green">{p.category}</span>{' '}
                      <span className="badge badge-green">Shop: {p.shop_name} ({p.shop_status})</span>{' '}
                      {p.is_featured && <span className="badge badge-amber">Featured</span>}
                      <h3 style={{ margin: '8px 0 4px' }}>{p.name}</h3>
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        {formatLkr(p.price_lkr, p.price_unit)} • Qty: {p.quantity} ({p.availability}) • Seller: {p.owner_name} • WA: {p.whatsapp_number}
                      </p>
                      <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{p.description}</p>
                      {p.images?.length > 0 && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                          {p.images.map((img, i) => (
                            <img key={img + i} src={assetUrl(img)} alt={p.name} style={{ width: 84, height: 56, objectFit: 'cover', borderRadius: 8 }} />
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingProduct({ ...p })}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateProductStatus(p.id, p.status, { is_featured: !p.is_featured })}
                      >
                        {p.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => openProductDeleteModal(p)}>
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 300 }}
                      placeholder="Admin notes for seller..."
                      value={notesById[`p_${p.id}`] ?? p.admin_notes ?? ''}
                      onChange={(e) => setNotesById({ ...notesById, [`p_${p.id}`]: e.target.value })}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => updateProductStatus(p.id, 'APPROVED')}>
                      <CheckCircle size={14} /> Approve Product
                    </button>
                    <button type="button" className="btn btn-amber btn-sm" onClick={() => updateProductStatus(p.id, 'CHANGES_REQUESTED')}>
                      <AlertTriangle size={14} /> Request Changes
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateProductStatus(p.id, 'REJECTED')}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'marketplace-enquiries' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Marketplace Product Enquiries</h2>
          <div className="alert alert-info">
            Customer WhatsApp contact is strictly gated by <strong>whatsapp_consent</strong>. Clicking WhatsApp opens a manual pre-filled link; messages are never auto-sent.
          </div>
          {(data?.productEnquiries || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No marketplace product enquiries yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Product & Shop</th>
                    <th>Qty</th>
                    <th>Message</th>
                    <th>WhatsApp Consent</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.productEnquiries || []).map((pe) => {
                    const waAllowed = Boolean(pe.whatsapp_consent && pe.customer_whatsapp);
                    const waUrl = waAllowed
                      ? buildWhatsAppUrl(
                          pe.customer_whatsapp,
                          `Hello ${pe.customer_name}, this is A to Z Tour Guide following up on your Marketplace enquiry #${pe.id} for "${pe.product_name}".`
                        )
                      : '';
                    return (
                      <tr key={pe.id}>
                        <td>
                          <strong>{pe.customer_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pe.customer_email}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {pe.customer_phone} {waAllowed ? `• WA: ${pe.customer_whatsapp}` : ''}
                          </div>
                        </td>
                        <td>
                          <Link to={`/marketplace/product/${pe.product_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                            {pe.product_name}
                          </Link>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pe.shop_name}</div>
                        </td>
                        <td>{pe.quantity_requested}</td>
                        <td style={{ maxWidth: 260 }}>{pe.message}</td>
                        <td>
                          <span className={`badge ${pe.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                            {pe.whatsapp_consent ? 'Consent Granted' : 'No WhatsApp Consent'}
                          </span>
                        </td>
                        <td><span className="badge badge-amber">{pe.status}</span></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {waAllowed ? (
                              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                                <MessageCircle size={13} /> Contact Customer on WhatsApp
                              </a>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Use email/phone only</span>
                            )}
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateMarketEnquiryStatus(pe.id, 'CONTACTED')}>
                                Contacted
                              </button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateMarketEnquiryStatus(pe.id, 'RESOLVED')}>
                                Resolve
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

      {tab === 'bookings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Platform Bookings Management</h2>
          {(data?.bookings || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No bookings recorded yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Customer</th>
                    <th>Listing</th>
                    <th>Dates & Guests</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Admin Controls</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.bookings || []).map((b) => (
                    <tr key={b.id}>
                      <td>#{b.id}</td>
                      <td>
                        <strong>{b.customer_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.customer_email}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{b.customer_phone}</div>
                      </td>
                      <td>
                        <Link to={`/listing/${b.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                          {b.listing_name}
                        </Link>
                      </td>
                      <td>
                        {b.check_in_date}{b.check_out_date ? ` → ${b.check_out_date}` : ''}
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.guests} guest(s)</div>
                      </td>
                      <td>{formatLkr(b.total_price_lkr)}</td>
                      <td><span className={`badge ${statusBadge(b.status)}`}>{b.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <input
                            className="input"
                            style={{ minWidth: 180, padding: '6px 8px', fontSize: '0.8rem' }}
                            placeholder="Admin note..."
                            value={notesById[`b_${b.id}`] ?? b.admin_notes ?? ''}
                            onChange={(e) => setNotesById({ ...notesById, [`b_${b.id}`]: e.target.value })}
                          />
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => updateBookingStatus(b.id, 'CONFIRMED')}>Confirm</button>
                            <button type="button" className="btn btn-amber btn-sm" onClick={() => updateBookingStatus(b.id, 'PENDING')}>Pending</button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => updateBookingStatus(b.id, 'CANCELLED')}>Cancel</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Customer Enquiries & WhatsApp Outreach</h2>
          <div className="alert alert-info">
            Clicking <strong>"Contact Customer on WhatsApp"</strong> opens WhatsApp with a pre-filled message for the Admin to review and send manually. Messages are never auto-sent.
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Listing</th>
                  <th>Message</th>
                  <th>WhatsApp Permission</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data?.enquiries || []).map((e) => {
                  const waAllowed = Boolean(e.whatsapp_consent && (e.customer_whatsapp || e.customer_phone));
                  const waUrl = waAllowed
                    ? buildWhatsAppUrl(
                        e.customer_whatsapp || e.customer_phone,
                        `Hello ${e.customer_name}, this is the A to Z Tour Guide concierge team following up on your enquiry #${e.id} regarding "${e.listing_name}".`
                      )
                    : '';
                  return (
                    <tr key={e.id}>
                      <td>
                        <strong>{e.customer_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{e.customer_email || 'No Email'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{e.customer_whatsapp || e.customer_phone}</div>
                      </td>
                      <td>
                        <Link to={`/listing/${e.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                          {e.listing_name}
                        </Link>
                      </td>
                      <td style={{ maxWidth: 280 }}>{e.message}</td>
                      <td>
                        <span className={`badge ${e.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                          {e.whatsapp_consent ? 'Consent Granted' : 'No WhatsApp Consent'}
                        </span>
                      </td>
                      <td><span className="badge badge-amber">{e.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {waAllowed ? (
                            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                              <MessageCircle size={13} /> Contact Customer on WhatsApp
                            </a>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Use email/phone only</span>
                          )}
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateEnquiryStatus(e.id, 'CONTACTED')}>
                              Mark Contacted
                            </button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateEnquiryStatus(e.id, 'RESOLVED')}>
                              Resolve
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
        </div>
      )}

      {tab === 'all-listings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>All Platform Listings</h2>
          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Search Listings</label>
              <input className="input" placeholder="Search name, category, town, district..." value={listingSearch} onChange={(e) => setListingSearch(e.target.value)} />
            </div>
            <div className="field">
              <label>Filter by Status</label>
              <select className="select" value={listingStatusFilter} onChange={(e) => setListingStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Flags</th>
                  <th>Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredListings.map((l) => (
                  <tr key={l.id}>
                    <td>#{l.id}</td>
                    <td>
                      <Link to={`/listing/${l.id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                        {l.name}
                      </Link>
                    </td>
                    <td>{l.sub_category || l.transport_type || l.category}</td>
                    <td>{l.gn_division?.name || l.town}, {l.district}</td>
                    <td><span className={`badge ${statusBadge(l.status)}`}>{l.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${l.is_featured ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => updateListingStatus(l.id, l.status, { is_featured: !l.is_featured })}
                        >
                          {l.is_featured ? 'Featured ★' : 'Feature'}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${l.is_deal ? 'btn-amber' : 'btn-secondary'}`}
                          onClick={() => updateListingStatus(l.id, l.status, { is_deal: !l.is_deal })}
                        >
                          {l.is_deal ? 'Deal Active' : 'Mark Deal'}
                        </button>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {l.status !== 'APPROVED' ? (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => updateListingStatus(l.id, 'APPROVED')}>
                            Approve
                          </button>
                        ) : (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateListingStatus(l.id, 'PENDING')}>
                            Move to Pending
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedAllListingId(selectedAllListingId === l.id ? null : l.id)}
                        >
                          {selectedAllListingId === l.id ? 'Hide Controls' : 'Show/Hide Fields'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setEditingListingMeta({
                              id: l.id,
                              name: l.name,
                              category: l.category,
                              sub_category_id: l.sub_category_id ? String(l.sub_category_id) : '',
                              sub_category: l.sub_category || '',
                              languages: Array.isArray(l.languages) ? l.languages.map((lg) => lg.code) : [],
                              price_lkr: Number(l.price_lkr || 0),
                              price_unit: l.price_unit || '',
                              loc: {
                                country: l.country || 'Sri Lanka',
                                province: l.province || '',
                                district: l.district || '',
                                ds_division: l.ds_division || '',
                                gs_division: l.gn_division?.name || '',
                                gn_division_id: l.gn_division_id ? String(l.gn_division_id) : '',
                                town: l.town || '',
                              },
                            })
                          }
                        >
                          <Pencil size={13} /> Edit Category / GS / Price
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {editingListingMeta && (
            <div className="panel" style={{ marginTop: 16, border: '1px solid var(--border-strong)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>
                  Edit Listing #{editingListingMeta.id} — {editingListingMeta.name}
                </h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingListingMeta(null)}>
                  Cancel Edit
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  setFeedback('');
                  try {
                    await apiRequest(`/api/admin/listings/${editingListingMeta.id}`, {
                      method: 'PATCH',
                      body: {
                        category: editingListingMeta.category,
                        sub_category_id: editingListingMeta.sub_category_id ? Number(editingListingMeta.sub_category_id) : null,
                        languages: editingListingMeta.languages || [],
                        country: editingListingMeta.loc.country || 'Sri Lanka',
                        province: editingListingMeta.loc.province,
                        district: editingListingMeta.loc.district,
                        ds_division: editingListingMeta.loc.ds_division,
                        gn_division_id: editingListingMeta.loc.gn_division_id ? Number(editingListingMeta.loc.gn_division_id) : null,
                        town: editingListingMeta.loc.town,
                        price_lkr: Number(editingListingMeta.price_lkr || 0),
                        price_unit: editingListingMeta.price_unit,
                      },
                    });
                    setFeedback(`Listing #${editingListingMeta.id} category, languages, location, and price updated.`);
                    setEditingListingMeta(null);
                    await loadAdmin();
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              >
                <div className="form-grid" style={{ marginBottom: 12 }}>
                  <MainCategorySelect
                    categories={(taxonomy.main_categories || []).map((c) => ({ key: c.key, label: c.label }))}
                    value={editingListingMeta.category}
                    includeAllOption={false}
                    onChange={(nextCat) =>
                      setEditingListingMeta((prev) => ({ ...prev, category: nextCat, sub_category_id: '', sub_category: '' }))
                    }
                  />
                  <SubCategorySelect
                    categories={(taxonomy.main_categories || []).map((mc) => ({
                      ...mc,
                      sub_categories: (taxonomy.sub_categories || []).filter((sc) => sc.main_category === mc.key && sc.is_active),
                    }))}
                    mainCategory={editingListingMeta.category}
                    value={editingListingMeta.sub_category_id}
                    valueKey="id"
                    includeAllOption={false}
                    onChange={(nextSubId) =>
                      setEditingListingMeta((prev) => ({ ...prev, sub_category_id: nextSubId }))
                    }
                  />
                  <div className="field">
                    <label>Price (LKR)</label>
                    <input
                      type="number"
                      min={0}
                      className="input"
                      value={editingListingMeta.price_lkr}
                      onChange={(e) =>
                        setEditingListingMeta((prev) => ({ ...prev, price_lkr: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Price Unit</label>
                    <input
                      className="input"
                      value={editingListingMeta.price_unit}
                      onChange={(e) =>
                        setEditingListingMeta((prev) => ({ ...prev, price_unit: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <LanguageFilterGroup
                  languages={(taxonomy.languages || []).filter((lg) => lg.is_active)}
                  selected={editingListingMeta.languages}
                  onChange={(nextLangs) => setEditingListingMeta((prev) => ({ ...prev, languages: nextLangs }))}
                  label="Supported Service Languages"
                />
                <div style={{ marginTop: 12 }}>
                  <LocationCascader
                    value={editingListingMeta.loc}
                    onChange={(nextLoc) => setEditingListingMeta((prev) => ({ ...prev, loc: nextLoc }))}
                    includeSpecificPlace={false}
                    selectionMode="record"
                  />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <button type="submit" className="btn btn-primary btn-sm">Save Listing Metadata</button>
                </div>
              </form>
            </div>
          )}
          {selectedAllListingId && (() => {
            const activeListing = (data?.listings || []).find((item) => item.id === selectedAllListingId);
            if (!activeListing) return null;
            return (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ margin: 0 }}>
                    #{activeListing.id} — {activeListing.name} ({activeListing.status})
                  </h3>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedAllListingId(null)}>
                    Close Visibility Panel
                  </button>
                </div>
                <ListingVisibilityControls listing={activeListing} onToggle={updateListingVisibility} />
              </div>
            );
          })()}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Traveler Reviews Moderation</h2>
          {(data?.reviews || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No reviews submitted yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Listing</th>
                    <th>Author</th>
                    <th>Rating</th>
                    <th>Comment</th>
                    <th>Visibility</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.reviews || []).map((r) => (
                    <tr key={r.id}>
                      <td>#{r.id}</td>
                      <td>
                        <Link to={`/listing/${r.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                          {r.listing_name}
                        </Link>
                      </td>
                      <td>{r.author_name}</td>
                      <td>{'★'.repeat(r.rating)} ({r.rating}/5)</td>
                      <td style={{ maxWidth: 320 }}>{r.comment}</td>
                      <td>
                        <span className={`badge ${r.is_hidden ? 'badge-rose' : 'badge-green'}`}>
                          {r.is_hidden ? 'Hidden' : 'Visible'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleReviewVisibility(r)}>
                          {r.is_hidden ? <><Eye size={13} /> Restore</> : <><EyeOff size={13} /> Hide</>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'cleanup' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="panel">
            <h2 style={{ marginTop: 0 }}>Section A — Safe Housekeeping</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Preview each housekeeping target first and confirm with <code>DELETE</code>. Active reset tokens, unread recent notifications (&lt; 30 days), referenced uploads, and <code>/seed-images/*</code> are strictly protected.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14 }}>
              <div style={{ padding: 16, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1rem' }}>Orphaned Uploads (&gt; 24h)</h3>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong>{cleanupSummary?.orphaned_uploads ?? 0}</strong> file(s) ({((cleanupSummary?.orphaned_uploads_bytes || 0) / 1024).toFixed(1)} KB)
                  </p>
                  {(cleanupSummary?.recent_unreferenced_uploads_under_24h ?? 0) > 0 && (
                    <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {cleanupSummary.recent_unreferenced_uploads_under_24h} recent file(s) &le; 24h retained automatically.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    openCleanupModal({
                      kind: 'orphaned-uploads',
                      title: 'Preview & Purge Orphaned Uploads',
                      previewUrl: '/api/admin/cleanup/orphaned-uploads/preview',
                      deleteUrl: '/api/admin/cleanup/orphaned-uploads',
                    })
                  }
                >
                  Preview &amp; Clean Uploads
                </button>
              </div>

              <div style={{ padding: 16, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1rem' }}>Expired / Used Reset Tokens</h3>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong>{cleanupSummary?.expired_or_used_reset_tokens ?? 0}</strong> removable token(s)
                  </p>
                  <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Active unexpired unused tokens ({cleanupSummary?.active_reset_tokens_retained ?? 0}) are untouched.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    openCleanupModal({
                      kind: 'password-reset-tokens',
                      title: 'Preview & Purge Expired / Used Reset Tokens',
                      previewUrl: '/api/admin/cleanup/password-reset-tokens/preview',
                      deleteUrl: '/api/admin/cleanup/password-reset-tokens',
                    })
                  }
                >
                  Preview &amp; Purge Tokens
                </button>
              </div>

              <div style={{ padding: 16, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1rem' }}>Read / Old Notifications</h3>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Read: <strong>{cleanupSummary?.read_notifications ?? 0}</strong> • &gt;30d: <strong>{cleanupSummary?.notifications_older_than_30d ?? 0}</strong> • Eligible: <strong>{cleanupSummary?.prunable_notifications ?? 0}</strong>
                  </p>
                </div>
                <select
                  aria-label="Notification prune filter"
                  className="select"
                  value={notificationCleanupMode}
                  onChange={(e) => setNotificationCleanupMode(e.target.value)}
                >
                  <option value="read_or_old">Read or older than 30 days</option>
                  <option value="read">Read notifications only</option>
                  <option value="old">Older than 30 days only</option>
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    openCleanupModal({
                      kind: 'notifications',
                      title: 'Preview & Prune Notifications',
                      previewUrl: `/api/admin/cleanup/notifications/preview?mode=${encodeURIComponent(notificationCleanupMode)}`,
                      deleteUrl: '/api/admin/cleanup/notifications',
                      extraBody: { mode: notificationCleanupMode },
                    })
                  }
                >
                  Preview &amp; Prune Notifications
                </button>
              </div>
            </div>
          </div>

          <div className="panel">
            <h2 style={{ marginTop: 0 }}>Section B — Individual Content Cleanup</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Select a specific enquiry, product enquiry, or advertisement to preview dependencies and permanently delete with explicit <code>DELETE</code> confirmation.
            </p>

            <h3 style={{ marginBottom: 8 }}>Listing Enquiries ({data?.enquiries?.length || 0})</h3>
            {(data?.enquiries || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>No listing enquiries present.</p>
            ) : (
              <div className="table-wrap" style={{ marginBottom: 18 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Customer</th>
                      <th>Listing</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Cleanup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.enquiries || []).map((e) => (
                      <tr key={e.id}>
                        <td>#{e.id}</td>
                        <td>
                          <strong>{e.customer_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {e.customer_email || 'No Email'} • {e.customer_phone || '—'}
                          </div>
                        </td>
                        <td>{e.listing_name}</td>
                        <td><span className="badge badge-amber">{e.status}</span></td>
                        <td style={{ fontSize: '0.8rem' }}>{e.created_at}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              openCleanupModal({
                                kind: 'enquiry',
                                title: `Preview & Delete Enquiry #${e.id}`,
                                previewUrl: `/api/admin/cleanup/enquiries/${e.id}/preview`,
                                deleteUrl: `/api/admin/cleanup/enquiries/${e.id}`,
                              })
                            }
                          >
                            <Trash2 size={13} /> Preview &amp; Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3 style={{ marginBottom: 8 }}>Marketplace Product Enquiries ({data?.productEnquiries?.length || 0})</h3>
            {(data?.productEnquiries || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>No marketplace product enquiries present.</p>
            ) : (
              <div className="table-wrap" style={{ marginBottom: 18 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Customer</th>
                      <th>Product / Shop</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Cleanup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.productEnquiries || []).map((pe) => (
                      <tr key={pe.id}>
                        <td>#{pe.id}</td>
                        <td>
                          <strong>{pe.customer_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {pe.customer_email || 'No Email'} • {pe.customer_phone || '—'}
                          </div>
                        </td>
                        <td>{pe.product_name} ({pe.shop_name})</td>
                        <td><span className="badge badge-amber">{pe.status}</span></td>
                        <td style={{ fontSize: '0.8rem' }}>{pe.created_at}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              openCleanupModal({
                                kind: 'product-enquiry',
                                title: `Preview & Delete Product Enquiry #${pe.id}`,
                                previewUrl: `/api/admin/cleanup/product-enquiries/${pe.id}/preview`,
                                deleteUrl: `/api/admin/cleanup/product-enquiries/${pe.id}`,
                              })
                            }
                          >
                            <Trash2 size={13} /> Preview &amp; Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3 style={{ marginBottom: 8 }}>Advertisements ({data?.advertisements?.length || 0})</h3>
            {(data?.advertisements || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No advertisements present.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Advertisement</th>
                      <th>Owner / Listing</th>
                      <th>Status</th>
                      <th>Dates</th>
                      <th>Cleanup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.advertisements || []).map((a) => (
                      <tr key={a.id}>
                        <td>#{a.id}</td>
                        <td>
                          <strong>{a.title}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.ad_type}</div>
                        </td>
                        <td>
                          {a.owner_name}
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.listing_name || 'No linked listing'}</div>
                        </td>
                        <td><span className={`badge ${statusBadge(a.status)}`}>{a.status}</span></td>
                        <td style={{ fontSize: '0.8rem' }}>{a.start_date || '—'} → {a.end_date || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              openCleanupModal({
                                kind: 'advertisement',
                                title: `Preview & Delete Advertisement #${a.id}`,
                                previewUrl: `/api/admin/cleanup/advertisements/${a.id}/preview`,
                                deleteUrl: `/api/admin/cleanup/advertisements/${a.id}`,
                              })
                            }
                          >
                            <Trash2 size={13} /> Preview &amp; Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel">
            <h2 style={{ marginTop: 0 }}>Section C — Rejected Customer Cleanup</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Safely remove individual <strong>REJECTED</strong> Customer accounts with zero protected dependencies (0 bookings, 0 reviews, 0 enquiries, 0 product enquiries). Approved/Pending customers, Business Owners, and Admins are strictly excluded.
            </p>
            {rejectedCustomers.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No rejected Customer accounts found.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Email / Phone</th>
                      <th>Registered</th>
                      <th>Status</th>
                      <th>Bookings</th>
                      <th>Reviews</th>
                      <th>Enquiries</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rejectedCustomers.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>ID #{c.id}</div>
                        </td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>{c.email || 'No Email'}</div>
                          <div style={{ color: 'var(--text-secondary)' }}>{c.phone || '—'}</div>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>{c.created_at}</td>
                        <td><span className="badge badge-rose">{c.status}</span></td>
                        <td>{c.booking_count}</td>
                        <td>{c.review_count}</td>
                        <td>{c.enquiry_count + c.product_enquiry_count}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              openCleanupModal({
                                kind: 'rejected-customer',
                                title: `Preview & Delete Rejected Customer #${c.id}`,
                                previewUrl: `/api/admin/cleanup/customers/${c.id}/delete-preview`,
                                deleteUrl: `/api/admin/cleanup/customers/${c.id}`,
                              })
                            }
                          >
                            <Trash2 size={13} /> Preview &amp; Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel">
            <h2 style={{ marginTop: 0 }}>Section D — Content Status Overview (Read-Only)</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Phase A read-only inventory. Rejected accounts and pending/rejected listings, shops, and products are reviewed individually in their dedicated moderation tabs.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Rejected Customers</div>
                <strong style={{ fontSize: '1.35rem', color: '#be123c' }}>{cleanupSummary?.rejected_customers ?? 0}</strong>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchTab('users')}>Open Users</button>
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Rejected Business Owners</div>
                <strong style={{ fontSize: '1.35rem', color: '#be123c' }}>{cleanupSummary?.rejected_business_owners ?? 0}</strong>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchTab('users')}>Open Users</button>
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending / Rejected Listings</div>
                <strong style={{ fontSize: '1.35rem', color: '#fbbf24' }}>{cleanupSummary?.pending_or_rejected_listings ?? 0}</strong>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchTab('all-listings')}>Open Listings</button>
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending / Rejected Shops</div>
                <strong style={{ fontSize: '1.35rem', color: '#fbbf24' }}>{cleanupSummary?.pending_or_rejected_shops ?? 0}</strong>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchTab('shops')}>Open Shops</button>
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending / Rejected Products</div>
                <strong style={{ fontSize: '1.35rem', color: '#fbbf24' }}>{cleanupSummary?.pending_or_rejected_products ?? 0}</strong>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchTab('products')}>Open Products</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'taxonomy' && (
        <div className="panel" data-testid="admin-taxonomy-panel">
          <h2 style={{ marginTop: 0 }}>Manage Main Categories → Sub Categories &amp; Supported Languages</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 16 }}>
            Add, edit, reorder, enable/disable, or deactivate Sub Categories per Main Category and Languages without modifying existing listings.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 18, marginBottom: 22 }}>
            <form
              className="panel"
              style={{ margin: 0, background: 'var(--surface-subtle)' }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                setFeedback('');
                try {
                  if (editingSubCat) {
                    await apiRequest(`/api/admin/sub-categories/${editingSubCat.id}`, {
                      method: 'PATCH',
                      body: editingSubCat,
                    });
                    setFeedback(`Updated sub-category "${editingSubCat.name}".`);
                    setEditingSubCat(null);
                  } else {
                    await apiRequest('/api/admin/sub-categories', {
                      method: 'POST',
                      body: newSubCat,
                    });
                    setFeedback(`Added sub-category "${newSubCat.name}" under ${newSubCat.main_category}.`);
                    setNewSubCat((prev) => ({ ...prev, name: '', sort_order: prev.sort_order + 1 }));
                  }
                  invalidateTaxonomyCache();
                  await loadAdmin();
                } catch (err) {
                  setError(err.message);
                }
              }}
            >
              <h3 style={{ marginTop: 0 }}>
                {editingSubCat ? `Edit Sub Category #${editingSubCat.id}` : 'Add Sub Category'}
              </h3>
              <div className="form-grid">
                <MainCategorySelect
                  categories={(taxonomy.main_categories || [])}
                  value={editingSubCat ? editingSubCat.main_category : newSubCat.main_category}
                  includeAllOption={false}
                  label="Main Category"
                  required
                  onChange={(val) =>
                    editingSubCat
                      ? setEditingSubCat((p) => ({ ...p, main_category: val }))
                      : setNewSubCat((p) => ({ ...p, main_category: val }))
                  }
                />
                <div className="field">
                  <label>Sub Category Name *</label>
                  <input
                    className="input"
                    placeholder="e.g., 5 Day Cultural Tour"
                    value={editingSubCat ? editingSubCat.name : newSubCat.name}
                    onChange={(e) =>
                      editingSubCat
                        ? setEditingSubCat((p) => ({ ...p, name: e.target.value }))
                        : setNewSubCat((p) => ({ ...p, name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label>Display Order</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={editingSubCat ? editingSubCat.sort_order : newSubCat.sort_order}
                    onChange={(e) => {
                      const val = Number(e.target.value || 0);
                      editingSubCat
                        ? setEditingSubCat((p) => ({ ...p, sort_order: val }))
                        : setNewSubCat((p) => ({ ...p, sort_order: val }));
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  {editingSubCat ? 'Save Sub Category' : 'Add Sub Category'}
                </button>
                {editingSubCat && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingSubCat(null)}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <form
              className="panel"
              style={{ margin: 0, background: 'var(--surface-subtle)' }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                setFeedback('');
                try {
                  if (editingLang) {
                    await apiRequest(`/api/admin/languages/${editingLang.id}`, {
                      method: 'PATCH',
                      body: editingLang,
                    });
                    setFeedback(`Updated language "${editingLang.name}".`);
                    setEditingLang(null);
                  } else {
                    await apiRequest('/api/admin/languages', {
                      method: 'POST',
                      body: newLang,
                    });
                    setFeedback(`Added language "${newLang.name}" (${newLang.code}).`);
                    setNewLang((prev) => ({ name: '', code: '', sort_order: prev.sort_order + 1 }));
                  }
                  invalidateTaxonomyCache();
                  await loadAdmin();
                } catch (err) {
                  setError(err.message);
                }
              }}
            >
              <h3 style={{ marginTop: 0 }}>
                {editingLang ? `Edit Language #${editingLang.id}` : 'Add Service Language'}
              </h3>
              <div className="form-grid">
                <div className="field">
                  <label>Language Name *</label>
                  <input
                    className="input"
                    placeholder="e.g., French, German, Japanese"
                    value={editingLang ? editingLang.name : newLang.name}
                    onChange={(e) =>
                      editingLang
                        ? setEditingLang((p) => ({ ...p, name: e.target.value }))
                        : setNewLang((p) => ({ ...p, name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label>Code *</label>
                  <input
                    className="input"
                    placeholder="e.g., fr, de, ja"
                    value={editingLang ? editingLang.code : newLang.code}
                    onChange={(e) =>
                      editingLang
                        ? setEditingLang((p) => ({ ...p, code: e.target.value }))
                        : setNewLang((p) => ({ ...p, code: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label>Display Order</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={editingLang ? editingLang.sort_order : newLang.sort_order}
                    onChange={(e) => {
                      const val = Number(e.target.value || 0);
                      editingLang
                        ? setEditingLang((p) => ({ ...p, sort_order: val }))
                        : setNewLang((p) => ({ ...p, sort_order: val }));
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  {editingLang ? 'Save Language' : 'Add Language'}
                </button>
                {editingLang && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingLang(null)}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Configured Sub Categories ({(taxonomy.sub_categories || []).length})</h3>
            <div style={{ minWidth: 220 }}>
              <MainCategorySelect
                categories={(taxonomy.main_categories || [])}
                value={subCatFilterMain}
                onChange={setSubCatFilterMain}
                label="Filter by Main Category"
              />
            </div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 22 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Main Category</th>
                  <th>Sub Category</th>
                  <th>Order</th>
                  <th>Listings</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(taxonomy.sub_categories || [])
                  .filter((sc) => subCatFilterMain === 'all' || sc.main_category === subCatFilterMain)
                  .map((sc) => (
                    <tr key={sc.id}>
                      <td>{sc.main_category}</td>
                      <td><strong>{sc.name}</strong></td>
                      <td>{sc.sort_order}</td>
                      <td>{sc.listing_count || 0}</td>
                      <td>
                        <span className={`badge ${sc.is_active ? 'badge-green' : 'badge-rose'}`}>
                          {sc.is_active ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingSubCat({ id: sc.id, main_category: sc.main_category, name: sc.name, sort_order: sc.sort_order })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await apiRequest(`/api/admin/sub-categories/${sc.id}`, {
                                method: 'PATCH',
                                body: { is_active: !sc.is_active },
                              });
                              invalidateTaxonomyCache();
                              await loadAdmin();
                            }}
                          >
                            {sc.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-rose btn-sm"
                            onClick={async () => {
                              const res = await apiRequest(`/api/admin/sub-categories/${sc.id}`, { method: 'DELETE' });
                              setFeedback(res.deactivated ? `Deactivated "${sc.name}" (used by existing listings).` : `Deleted "${sc.name}".`);
                              invalidateTaxonomyCache();
                              await loadAdmin();
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <h3>Configured Languages ({(taxonomy.languages || []).length})</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Order</th>
                  <th>Listings</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(taxonomy.languages || []).map((lg) => (
                  <tr key={lg.id}>
                    <td><strong>{lg.name}</strong></td>
                    <td><code>{lg.code}</code></td>
                    <td>{lg.sort_order}</td>
                    <td>{lg.listing_count || 0}</td>
                    <td>
                      <span className={`badge ${lg.is_active ? 'badge-green' : 'badge-rose'}`}>
                        {lg.is_active ? 'ENABLED' : 'DISABLED'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingLang({ id: lg.id, name: lg.name, code: lg.code, sort_order: lg.sort_order })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await apiRequest(`/api/admin/languages/${lg.id}`, {
                              method: 'PATCH',
                              body: { is_active: !lg.is_active },
                            });
                            invalidateTaxonomyCache();
                            await loadAdmin();
                          }}
                        >
                          {lg.is_active ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'integrations' && integrations && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Live Backend, Database & External Integration Status</h2>
          <pre
            style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 16,
              overflowX: 'auto',
              fontSize: '0.84rem',
              color: '#047857',
            }}
          >
            {JSON.stringify(integrations, null, 2)}
          </pre>
        </div>
      )}
      {deleteModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="permanent-delete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleteModal.submitting) {
              setDeleteModal(null);
            }
          }}
        >
          <div className="modal-box" style={{ borderColor: 'rgba(244, 63, 94, 0.65)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <h2
                id="permanent-delete-title"
                style={{ margin: 0, color: '#be123c', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.15rem' }}
              >
                <AlertTriangle size={20} color="#f43f5e" /> PERMANENTLY DELETE BUSINESS OWNER
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={deleteModal.submitting}
                onClick={() => setDeleteModal(null)}
              >
                Cancel
              </button>
            </div>

            <div className="alert alert-error" style={{ marginTop: 12 }}>
              <strong>Warning: This action cannot be undone.</strong> Permanently deleting this Business Owner account removes the account, Business Owner profile, listings, shops, products, advertisements, notifications, and unreferenced uploaded files, and anonymizes cross-user reviews/enquiries.
            </div>

            {deleteModal.loading ? (
              <p style={{ color: 'var(--text-secondary)', margin: '16px 0' }}>Loading affected records summary...</p>
            ) : deleteModal.previewError ? (
              <div className="alert alert-error" style={{ marginTop: 12 }}>
                {deleteModal.previewError}
              </div>
            ) : (
              <form onSubmit={handleConfirmPermanentDelete} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.86rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div><strong>User ID:</strong> #{deleteModal.preview?.user?.id ?? deleteModal.user.id}</div>
                  <div><strong>Business Owner Name:</strong> {deleteModal.preview?.user?.name ?? deleteModal.user.name}</div>
                  <div><strong>Email:</strong> {deleteModal.preview?.user?.email || deleteModal.user.email || '— (Phone-only account)'}</div>
                  <div><strong>Business Name:</strong> {deleteModal.preview?.owner_profile?.business_name || deleteModal.user.owner_profile?.business_name || '—'}</div>
                  <div><strong>Business Type:</strong> {deleteModal.preview?.owner_profile?.business_type || deleteModal.user.owner_profile?.business_type || '—'}</div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 8,
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Listings</div>
                    <strong>{deleteModal.preview?.summary?.listingsCount ?? 0}</strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Bookings</div>
                    <strong>
                      {deleteModal.preview?.summary?.bookingsCount ?? 0}
                      {(deleteModal.preview?.summary?.activeBookingsCount ?? 0) > 0
                        ? ` (${deleteModal.preview.summary.activeBookingsCount} CONFIRMED/upcoming)`
                        : ''}
                    </strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Shops</div>
                    <strong>{deleteModal.preview?.summary?.shopsCount ?? 0}</strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Products</div>
                    <strong>{deleteModal.preview?.summary?.productsCount ?? 0}</strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Advertisements</div>
                    <strong>{deleteModal.preview?.summary?.advertisementsCount ?? 0}</strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Profile / Uploaded Photos</div>
                    <strong>
                      {deleteModal.preview?.summary?.profilePhotosCount ?? 0} profile / {deleteModal.preview?.summary?.uploadedFilesCount ?? 0} uploaded
                    </strong>
                  </div>
                </div>

                {deleteModal.preview?.blockedByActiveBookings ? (
                  <div className="alert alert-error">
                    <strong>Blocked by active customer bookings:</strong> This Business Owner has{' '}
                    {deleteModal.preview.summary.activeBookingsCount} CONFIRMED or upcoming booking(s) on their listings. Permanent deletion is blocked until active bookings are resolved or cancelled.
                  </div>
                ) : (
                  <>
                    {(deleteModal.preview?.summary?.bookingsCount ?? 0) > 0 && (
                      <div className="alert alert-info">
                        This owner has {deleteModal.preview.summary.bookingsCount} historical/non-active booking record(s) that will be permanently removed with their listings once you confirm below.
                      </div>
                    )}

                    <div className="field">
                      <label htmlFor="delete-confirm-email">
                        {deleteModal.user.email
                          ? <>Type exact target email (<code>{deleteModal.user.email}</code>)</>
                          : <>Type exact target phone number (<code>{deleteModal.user.phone}</code>)</>}
                      </label>
                      <input
                        id="delete-confirm-email"
                        className="input"
                        autoComplete="off"
                        placeholder={deleteModal.user.email || deleteModal.user.phone}
                        value={deleteModal.confirmEmail}
                        onChange={(e) => setDeleteModal((prev) => ({ ...prev, confirmEmail: e.target.value }))}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="delete-confirm-phrase">
                        Type exact confirmation phrase: <code>DELETE</code>
                      </label>
                      <input
                        id="delete-confirm-phrase"
                        className="input"
                        autoComplete="off"
                        placeholder="DELETE"
                        value={deleteModal.confirmPhrase}
                        onChange={(e) => setDeleteModal((prev) => ({ ...prev, confirmPhrase: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {deleteModal.submitError && (
                  <div className="alert alert-error">{deleteModal.submitError}</div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={deleteModal.submitting}
                    onClick={() => setDeleteModal(null)}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="btn btn-danger btn-sm"
                    disabled={
                      deleteModal.submitting ||
                      Boolean(deleteModal.preview?.blockedByActiveBookings) ||
                      (deleteModal.user.email
                        ? deleteModal.confirmEmail.trim().toLowerCase() !== String(deleteModal.user.email || '').trim().toLowerCase()
                        : deleteModal.confirmEmail.replace(/\s+/g, '') !== String(deleteModal.user.phone || '').replace(/\s+/g, '')) ||
                      deleteModal.confirmPhrase !== 'DELETE'
                    }
                  >
                    <Trash2 size={14} />{' '}
                    {deleteModal.submitting ? 'Deleting...' : 'PERMANENTLY DELETE BUSINESS OWNER'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {productDeleteModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-delete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !productDeleteModal.submitting) {
              setProductDeleteModal(null);
            }
          }}
        >
          <div className="modal-box" style={{ borderColor: 'rgba(244, 63, 94, 0.65)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <h2
                id="product-delete-title"
                style={{ margin: 0, color: '#be123c', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.15rem' }}
              >
                <AlertTriangle size={20} color="#f43f5e" /> DELETE MARKETPLACE PRODUCT
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={productDeleteModal.submitting}
                onClick={() => setProductDeleteModal(null)}
              >
                Cancel
              </button>
            </div>

            <div className="alert alert-error" style={{ marginTop: 12 }}>
              <strong>Warning: This action cannot be undone.</strong> Deleting this product permanently removes it along with any associated product enquiries, favorites, and unreferenced uploaded product images.
            </div>

            <form onSubmit={handleConfirmProductDelete} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.86rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div><strong>Product ID:</strong> #{productDeleteModal.product.id}</div>
                <div><strong>Product Name:</strong> {productDeleteModal.product.name}</div>
                <div><strong>Shop:</strong> {productDeleteModal.product.shop_name || '—'}</div>
                <div><strong>Seller:</strong> {productDeleteModal.product.owner_name || '—'}</div>
                <div><strong>Category:</strong> {productDeleteModal.product.category}</div>
                <div><strong>Images:</strong> {(productDeleteModal.product.images || []).length}</div>
              </div>

              <div className="field">
                <label htmlFor="product-delete-confirm-phrase">
                  Type exact confirmation phrase: <code>DELETE</code>
                </label>
                <input
                  id="product-delete-confirm-phrase"
                  className="input"
                  autoComplete="off"
                  placeholder="DELETE"
                  value={productDeleteModal.confirmPhrase}
                  onChange={(e) => setProductDeleteModal((prev) => ({ ...prev, confirmPhrase: e.target.value }))}
                />
              </div>

              {productDeleteModal.submitError && (
                <div className="alert alert-error">{productDeleteModal.submitError}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={productDeleteModal.submitting}
                  onClick={() => setProductDeleteModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger btn-sm"
                  disabled={productDeleteModal.submitting || productDeleteModal.confirmPhrase !== 'DELETE'}
                >
                  <Trash2 size={14} />{' '}
                  {productDeleteModal.submitting ? 'Deleting...' : 'DELETE PRODUCT PERMANENTLY'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {cleanupModal && (() => {
        const preview = cleanupModal.preview;
        const zeroHousekeepingCount =
          (cleanupModal.kind === 'orphaned-uploads' && (preview?.count ?? 0) === 0) ||
          (cleanupModal.kind === 'password-reset-tokens' && (preview?.count ?? 0) === 0) ||
          (cleanupModal.kind === 'notifications' && (preview?.total_count ?? 0) === 0);
        const isBlockedAction =
          cleanupModal.kind === 'rejected-customer' && !Boolean(preview?.safe_to_delete);

        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cleanup-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !cleanupModal.submitting) {
                setCleanupModal(null);
              }
            }}
          >
            <div className="modal-box" style={{ borderColor: 'rgba(244, 63, 94, 0.65)', maxWidth: 640 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <h2
                  id="cleanup-modal-title"
                  style={{ margin: 0, color: '#be123c', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.12rem' }}
                >
                  <AlertTriangle size={20} color="#f43f5e" /> {cleanupModal.title}
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={cleanupModal.submitting}
                  onClick={() => setCleanupModal(null)}
                >
                  Cancel
                </button>
              </div>

              {cleanupModal.loading ? (
                <p style={{ color: 'var(--text-secondary)', margin: '16px 0' }}>Loading cleanup preview...</p>
              ) : cleanupModal.previewError ? (
                <div className="alert alert-error" style={{ marginTop: 12 }}>
                  {cleanupModal.previewError}
                </div>
              ) : (
                <form onSubmit={handleConfirmCleanup} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                  {cleanupModal.kind === 'orphaned-uploads' && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
                      <div><strong>Removable Orphaned Files (&gt; 24h):</strong> {preview.count} ({((preview.total_size_bytes || 0) / 1024).toFixed(1)} KB)</div>
                      <div><strong>Recent Unreferenced Files (&le; 24h, retained):</strong> {preview.recent_unreferenced_under_24h || 0}</div>
                      {preview.files?.length > 0 ? (
                        <ul style={{ margin: '8px 0 0', paddingLeft: 18, maxHeight: 160, overflowY: 'auto' }}>
                          {preview.files.map((f) => (
                            <li key={f.filename}>
                              <code>{f.url}</code> — {(f.size_bytes / 1024).toFixed(1)} KB, age {f.age_hours}h ({f.reason})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p style={{ margin: '8px 0 0', color: 'var(--text-muted)' }}>No removable orphaned files found.</p>
                      )}
                    </div>
                  )}

                  {cleanupModal.kind === 'password-reset-tokens' && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
                      <div><strong>Removable Tokens:</strong> {preview.count} (Expired: {preview.expired_count}, Used: {preview.used_count})</div>
                      <div><strong>Active Tokens Retained:</strong> {preview.active_retained_count}</div>
                      {preview.tokens?.length > 0 ? (
                        <ul style={{ margin: '8px 0 0', paddingLeft: 18, maxHeight: 160, overflowY: 'auto' }}>
                          {preview.tokens.map((t) => (
                            <li key={t.id}>
                              Token #{t.id} — {t.user_name || `User #${t.user_id}`} • {t.reason} • Expires: {t.expires_at}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p style={{ margin: '8px 0 0', color: 'var(--text-muted)' }}>No expired or used reset tokens found.</p>
                      )}
                    </div>
                  )}

                  {cleanupModal.kind === 'notifications' && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div><strong>Filter:</strong> {preview.label}</div>
                      <div><strong>Eligible Notifications:</strong> {preview.total_count} (Unread recent retained: {preview.unread_recent_retained_count})</div>
                      <div>
                        <strong>Date Range:</strong>{' '}
                        {preview.date_range?.oldest_created_at
                          ? `${preview.date_range.oldest_created_at} → ${preview.date_range.newest_created_at}`
                          : '—'}
                      </div>
                      {preview.by_user?.length > 0 && (
                        <div>
                          <strong>Count by User:</strong>{' '}
                          {preview.by_user.map((u) => `${u.user_name} (${u.count})`).join(', ')}
                        </div>
                      )}
                      {preview.total_count === 0 && (
                        <p style={{ margin: 0, color: 'var(--text-muted)' }}>No read or 30+ day notifications match.</p>
                      )}
                    </div>
                  )}

                  {cleanupModal.kind === 'enquiry' && preview?.enquiry && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div><strong>Enquiry ID:</strong> #{preview.enquiry.id}</div>
                      <div><strong>Customer:</strong> {preview.enquiry.customer_name}</div>
                      <div><strong>Email / Phone:</strong> {preview.enquiry.customer_email || 'No Email'} • {preview.enquiry.customer_phone || '—'}</div>
                      <div><strong>Listing:</strong> {preview.enquiry.listing_name || `#${preview.enquiry.listing_id}`}</div>
                      <div><strong>Status:</strong> {preview.enquiry.status} • <strong>Created:</strong> {preview.enquiry.created_at}</div>
                      <div><strong>Message:</strong> {preview.enquiry.message}</div>
                    </div>
                  )}

                  {cleanupModal.kind === 'product-enquiry' && preview?.productEnquiry && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div><strong>Product Enquiry ID:</strong> #{preview.productEnquiry.id}</div>
                      <div><strong>Customer:</strong> {preview.productEnquiry.customer_name}</div>
                      <div><strong>Email / Phone:</strong> {preview.productEnquiry.customer_email || 'No Email'} • {preview.productEnquiry.customer_phone || '—'}</div>
                      <div><strong>Product / Shop:</strong> {preview.productEnquiry.product_name} ({preview.productEnquiry.shop_name})</div>
                      <div><strong>Status:</strong> {preview.productEnquiry.status} • <strong>Created:</strong> {preview.productEnquiry.created_at}</div>
                      <div><strong>Message:</strong> {preview.productEnquiry.message}</div>
                    </div>
                  )}

                  {cleanupModal.kind === 'advertisement' && preview?.advertisement && (
                    <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div><strong>Advertisement ID:</strong> #{preview.advertisement.id}</div>
                      <div><strong>Title:</strong> {preview.advertisement.title} ({preview.advertisement.ad_type})</div>
                      <div><strong>Owner:</strong> {preview.advertisement.owner_name || `#${preview.advertisement.owner_id}`}</div>
                      <div><strong>Listing:</strong> {preview.advertisement.listing_name || '—'}</div>
                      <div><strong>Status:</strong> {preview.advertisement.status} • <strong>Dates:</strong> {preview.advertisement.start_date || '—'} → {preview.advertisement.end_date || '—'}</div>
                      <div>
                        <strong>Banner Image:</strong> <code>{preview.advertisement.banner_image || '—'}</code>{' '}
                        {preview.banner_analysis?.is_seed_image ? '(Seed image — will NOT be deleted)' : preview.banner_analysis?.is_upload ? '(Upload — unlinked only if unreferenced)' : ''}
                      </div>
                      {preview.listing_flag_report && (
                        <div className="alert alert-info" style={{ marginTop: 6, marginBottom: 0 }}>
                          {preview.listing_flag_report.note}
                        </div>
                      )}
                    </div>
                  )}

                  {cleanupModal.kind === 'rejected-customer' && preview?.customer && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div
                        className={`alert ${preview.safe_to_delete ? 'alert-success' : 'alert-error'}`}
                        style={{ marginBottom: 0 }}
                      >
                        <strong>
                          {preview.safe_to_delete ? 'SAFE TO DELETE' : 'BLOCKED — HAS DEPENDENCIES'}
                        </strong>
                        {!preview.safe_to_delete && (
                          <div style={{ marginTop: 4, fontSize: '0.84rem' }}>
                            Cannot delete this customer because protected records exist: {(preview.blocking_reasons || []).join(', ')}.
                          </div>
                        )}
                      </div>

                      <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div><strong>Customer ID:</strong> #{preview.customer.id}</div>
                        <div><strong>Customer Name:</strong> {preview.customer.name}</div>
                        <div><strong>Email / Phone:</strong> {preview.customer.email || 'No Email'} • {preview.customer.phone || '—'}</div>
                        <div><strong>Status:</strong> {preview.customer.status} • <strong>Registered:</strong> {preview.customer.created_at}</div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8, fontSize: '0.82rem' }}>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Bookings</div>
                          <strong>{preview.summary?.booking_count ?? 0}</strong>
                        </div>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Reviews</div>
                          <strong>{preview.summary?.review_count ?? 0}</strong>
                        </div>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Enquiries</div>
                          <strong>{preview.summary?.enquiry_count ?? 0}</strong>
                        </div>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Product Enquiries</div>
                          <strong>{preview.summary?.product_enquiry_count ?? 0}</strong>
                        </div>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Favorites (cascade)</div>
                          <strong>{preview.summary?.favorite_count ?? 0}</strong>
                        </div>
                        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ color: 'var(--text-muted)' }}>Notifications (cascade)</div>
                          <strong>{preview.summary?.notification_count ?? 0}</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {!zeroHousekeepingCount && !isBlockedAction && (
                    <div className="field">
                      <label htmlFor="cleanup-confirm-phrase">
                        Type exact confirmation phrase: <code>DELETE</code>
                      </label>
                      <input
                        id="cleanup-confirm-phrase"
                        className="input"
                        autoComplete="off"
                        placeholder="DELETE"
                        value={cleanupModal.confirmPhrase}
                        onChange={(e) => setCleanupModal((prev) => ({ ...prev, confirmPhrase: e.target.value }))}
                      />
                    </div>
                  )}

                  {cleanupModal.submitError && (
                    <div className="alert alert-error">{cleanupModal.submitError}</div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={cleanupModal.submitting}
                      onClick={() => setCleanupModal(null)}
                    >
                      Close
                    </button>
                    {!zeroHousekeepingCount && !isBlockedAction && (
                      <button
                        type="submit"
                        className="btn btn-danger btn-sm"
                        disabled={cleanupModal.submitting || cleanupModal.confirmPhrase !== 'DELETE'}
                      >
                        <Trash2 size={14} />{' '}
                        {cleanupModal.submitting ? 'Executing...' : 'CONFIRM DELETE'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
