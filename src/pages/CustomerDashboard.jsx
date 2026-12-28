import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Send, MessageCircle, XCircle, Heart, User, KeyRound, ShoppingBag, Trash2 } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { useLanguage } from '../context/LanguageContext';

export function CustomerDashboard() {
  const { t, tStatus, tDistrict, tPrice } = useLanguage();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [tab, setTab] = useState('activity');
  const [activity, setActivity] = useState({ bookings: [], enquiries: [], productEnquiries: [] });
  const [favorites, setFavorites] = useState({ listings: [], products: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [profileForm, setProfileForm] = useState({ name: '', phone: '', whatsapp: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const loadCustomerData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [actData, favData] = await Promise.all([
        apiRequest('/api/customer/activity'),
        apiRequest('/api/customer/favorites'),
      ]);
      setActivity({
        bookings: actData.bookings || [],
        enquiries: actData.enquiries || [],
        productEnquiries: actData.productEnquiries || [],
      });
      setFavorites({
        listings: favData.listings || [],
        products: favData.products || [],
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        whatsapp: user.whatsapp || '',
      });
      loadCustomerData();
    }
  }, [user, loadCustomerData]);

  const handleCancelBooking = async (bookingId) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: { status: 'CANCELLED' },
      });
      setFeedback(`${t('bookingCancelledMsgPrefix')}${bookingId} ${t('bookingCancelledMsgSuffix')}`);
      loadCustomerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeFavoriteListing = async (listingId) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/customer/favorites/listing/${listingId}`, { method: 'DELETE' });
      setFeedback(t('removedListingFavMsg'));
      loadCustomerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeFavoriteProduct = async (productId) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/customer/favorites/product/${productId}`, { method: 'DELETE' });
      setFeedback(t('removedProductFavMsg'));
      loadCustomerData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: profileForm,
      });
      await refreshUser();
      setFeedback(t('profileUpdatedMsg'));
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError(t('authPasswordsMismatch'));
      return;
    }
    try {
      const res = await apiRequest('/api/auth/password', {
        method: 'PATCH',
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setFeedback(res.message || t('passwordUpdatedMsg'));
    } catch (err) {
      setError(err.message);
    }
  };

  const bookingBadge = (status) => {
    if (status === 'CONFIRMED') return 'badge-green';
    if (status === 'CANCELLED') return 'badge-rose';
    return 'badge-amber';
  };

  if (authLoading) return <div className="container section"><div className="panel">{t('checkingSession')}</div></div>;
  if (!user) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('loginRequiredTitle')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>{t('customerLoginRequiredDesc')}</p>
          <Link to="/login?next=/dashboard/customer" className="btn btn-primary btn-sm">{t('navLogin')}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle={t('customerDashSubtitle')} to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0 }}>{t('welcomePrefix')} {user.name}</h1>
            <p className="section-sub">{user.email || user.phone || t('phoneAccountLabel')} • {t('customerDashSubLine')}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/search" className="btn btn-secondary btn-sm">{t('browseSriLankaBtn')}</Link>
          <Link to="/marketplace" className="btn btn-primary btn-sm">{t('exploreMarketplaceBtn')}</Link>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="pill-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`pill-tab ${tab === 'activity' ? 'active' : ''}`} onClick={() => setTab('activity')}>
          {t('tabBookingsEnquiries')} ({activity.bookings.length + activity.enquiries.length + activity.productEnquiries.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'favorites' ? 'active' : ''}`} onClick={() => setTab('favorites')}>
          <Heart size={13} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('tabFavorites')} ({favorites.listings.length + favorites.products.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
          <User size={13} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> {t('tabProfilePassword')}
        </button>
      </div>

      {loading ? (
        <div className="panel">{t('loadingYourActivity')}</div>
      ) : (
        <>
          {tab === 'activity' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="panel">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CalendarCheck size={19} color="#34d399" /> {t('myBookingsHeading')} ({activity.bookings.length})
                </h2>
                {activity.bookings.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>{t('noBookingsYet')}</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t('thListing')}</th>
                          <th>{t('thLocation')}</th>
                          <th>{t('thDates')}</th>
                          <th>{t('thGuests')}</th>
                          <th>{t('thTotal')}</th>
                          <th>{t('thStatus')}</th>
                          <th>{t('thAction')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activity.bookings.map((b) => (
                          <tr key={b.id}>
                            <td>
                              <Link to={`/listing/${b.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                                {b.listing_name}
                              </Link>
                              {(b.owner_notes || b.admin_notes) && (
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                  {t('notePrefix')} {b.owner_notes || b.admin_notes}
                                </div>
                              )}
                            </td>
                            <td>{[b.town, b.district ? tDistrict(b.district) : ''].filter(Boolean).join(', ')}</td>
                            <td>{b.check_in_date}{b.check_out_date ? ` → ${b.check_out_date}` : ''}</td>
                            <td>{b.guests}</td>
                            <td>{tPrice(b.total_price_lkr)}</td>
                            <td><span className={`badge ${bookingBadge(b.status)}`}>{tStatus(b.status)}</span></td>
                            <td>
                              {b.status !== 'CANCELLED' ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleCancelBooking(b.id)}
                                >
                                  <XCircle size={13} /> {t('cancelBtn')}
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('cancelledText')}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="panel">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Send size={19} color="#34d399" /> {t('myEnquiriesHeading')} ({activity.enquiries.length})
                </h2>
                {activity.enquiries.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>{t('noEnquiriesYet')}</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t('thListing')}</th>
                          <th>{t('thMessage')}</th>
                          <th>{t('thPreferredDate')}</th>
                          <th>{t('thWhatsappConsent')}</th>
                          <th>{t('thStatus')}</th>
                          <th>{t('thAction')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activity.enquiries.map((e) => (
                          <tr key={e.id}>
                            <td>
                              <Link to={`/listing/${e.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                                {e.listing_name}
                              </Link>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{[e.town, e.district ? tDistrict(e.district) : ''].filter(Boolean).join(', ')}</div>
                            </td>
                            <td style={{ maxWidth: 300 }}>{e.message}</td>
                            <td>{e.preferred_date || t('flexibleDate')}</td>
                            <td>{e.whatsapp_consent ? t('yesLabel') : t('noLabel')}</td>
                            <td><span className="badge badge-green">{tStatus(e.status)}</span></td>
                            <td>
                              <a
                                href={buildWhatsAppUrl(e.whatsapp_number, `Hi ${e.listing_name}, following up on Enquiry #${e.id}.`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-whatsapp btn-sm"
                              >
                                <MessageCircle size={13} /> {t('whatsapp')}
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="panel">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShoppingBag size={19} color="#34d399" /> {t('myProductEnquiriesHeading')} ({activity.productEnquiries.length})
                </h2>
                {activity.productEnquiries.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>{t('noProductEnquiriesYet')}</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t('thProductShop')}</th>
                          <th>{t('thQty')}</th>
                          <th>{t('thMessage')}</th>
                          <th>{t('thWhatsappConsent')}</th>
                          <th>{t('thStatus')}</th>
                          <th>{t('thAction')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activity.productEnquiries.map((pe) => (
                          <tr key={pe.id}>
                            <td>
                              <Link to={`/marketplace/product/${pe.product_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                                {pe.product_name}
                              </Link>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pe.shop_name} • {tPrice(pe.price_lkr)}</div>
                            </td>
                            <td>{pe.quantity_requested}</td>
                            <td style={{ maxWidth: 280 }}>{pe.message}</td>
                            <td>{pe.whatsapp_consent ? t('yesLabel') : t('noLabel')}</td>
                            <td><span className="badge badge-green">{tStatus(pe.status)}</span></td>
                            <td>
                              <a
                                href={buildWhatsAppUrl(pe.product_whatsapp || pe.shop_whatsapp, `Hi ${pe.shop_name}, following up on Product Enquiry #${pe.id} for "${pe.product_name}".`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-whatsapp btn-sm"
                              >
                                <MessageCircle size={13} /> {t('whatsappSellerBtn')}
                              </a>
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

          {tab === 'favorites' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="panel">
                <h2 style={{ marginTop: 0 }}>{t('savedPlacesHeading')} ({favorites.listings.length})</h2>
                {favorites.listings.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>
                    {t('noSavedPlacesPrefix')} <strong>{t('savePlace')}</strong>
                  </p>
                ) : (
                  <div className="grid-cards">
                    {favorites.listings.map((l) => (
                      <div key={l.id} className="listing-card">
                        <div className="card-media" style={{ height: 150 }}>
                          <img src={assetUrl(l.images?.[0] || '/seed-images/hotel-colombo.svg')} alt={l.name} />
                        </div>
                        <div className="card-body">
                          <h3 className="card-title">{l.name}</h3>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{[l.town, l.district ? tDistrict(l.district) : ''].filter(Boolean).join(', ')}</p>
                          <div className="card-price">{tPrice(l.price_lkr, l.price_unit)}</div>
                          <div className="card-actions">
                            <Link to={`/listing/${l.id}`} className="btn btn-primary btn-sm">{t('viewListingBtn')}</Link>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => removeFavoriteListing(l.id)}>
                              <Trash2 size={13} /> {t('removeBtn')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <h2 style={{ marginTop: 0 }}>{t('savedProductsHeading')} ({favorites.products.length})</h2>
                {favorites.products.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>
                    {t('noSavedProductsPrefix')}{' '}
                    <Link to="/marketplace" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>{t('navMarketplace')}</Link>
                  </p>
                ) : (
                  <div className="grid-cards">
                    {favorites.products.map((p) => (
                      <div key={p.id} className="listing-card">
                        <div className="card-media" style={{ height: 150 }}>
                          <img src={assetUrl(p.images?.[0] || '/seed-images/ad-banner.svg')} alt={p.name} />
                        </div>
                        <div className="card-body">
                          <h3 className="card-title">{p.name}</h3>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.shop_name} • {tStatus(p.availability)}</p>
                          <div className="card-price">{tPrice(p.price_lkr, p.price_unit)}</div>
                          <div className="card-actions">
                            <Link to={`/marketplace/product/${p.id}`} className="btn btn-primary btn-sm">{t('viewProductBtn')}</Link>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => removeFavoriteProduct(p.id)}>
                              <Trash2 size={13} /> {t('removeBtn')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
              <form onSubmit={handleProfileSave} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <User size={18} color="#34d399" /> {t('editProfileHeading')}
                </h2>
                <div className="field">
                  <label>{t('emailAddressLabel')}</label>
                  <input className="input" value={user.email || t('notProvidedPhoneOnly')} readOnly />
                </div>
                <div className="field">
                  <label>{t('fullNameRequired')}</label>
                  <input
                    className="input"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('phoneLabel')}</label>
                  <input
                    className="input"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>{t('whatsappLabel')}</label>
                  <input
                    className="input"
                    value={profileForm.whatsapp}
                    onChange={(e) => setProfileForm({ ...profileForm, whatsapp: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                  {t('saveProfileChangesBtn')}
                </button>
              </form>

              <form onSubmit={handlePasswordChange} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KeyRound size={18} color="#34d399" /> {t('changePasswordHeading')}
                </h2>
                <div className="field">
                  <label>{t('currentPasswordRequired')}</label>
                  <input
                    type="password"
                    className="input"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('authNewPasswordRequired')}</label>
                  <input
                    type="password"
                    minLength={6}
                    className="input"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('authConfirmPasswordRequired')}</label>
                  <input
                    type="password"
                    minLength={6}
                    className="input"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                  {t('updatePasswordBtn')}
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
