import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Star, Phone, Mail, Globe, MessageCircle, CalendarCheck, Send, CheckCircle2, ArrowLeft, Heart, Building2, Maximize2, ExternalLink, Navigation } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { useLanguage } from '../context/LanguageContext';
import { getCountryConfig, isSriLankaCountry } from '../../shared/destinations';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl, parseMapCoordinates } from '../../shared/mapsLocation';

export function ListingDetailPage({ onEnquire, onBook }) {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, tCat, tSubCategory, tServiceLang, tBusinessType, tProvince, tDistrict, tDsDivision, tGsDivision, tCountryName, tStatus, tAdType, tOption, tPrice } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState(0);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  const [editingWebsite, setEditingWebsite] = useState(false);
  const [websiteDraft, setWebsiteDraft] = useState('');
  const [websiteMsg, setWebsiteMsg] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [lightboxState, setLightboxState] = useState({ open: false, images: [], index: 0, title: '' });

  const loadDetail = useCallback(() => {
    setLoading(true);
    apiRequest(`/api/listings/${id}`)
      .then((res) => {
        setData(res);
        setWebsiteDraft(res.listing?.website_url || '');
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (data?.listing?.name) {
      document.title = `${data.listing.name} — A to Z Tour Guide`;
    }
  }, [data?.listing?.name]);

  useEffect(() => {
    if (!user) {
      setIsFavorite(false);
      return;
    }
    apiRequest('/api/customer/favorites')
      .then((d) => setIsFavorite((d.listingIds || []).includes(Number(id))))
      .catch(() => {});
  }, [user, id]);

  const toggleFavorite = async () => {
    if (!user) return;
    try {
      await apiRequest(`/api/customer/favorites/listing/${id}`, {
        method: isFavorite ? 'DELETE' : 'POST',
      });
      setIsFavorite((v) => !v);
    } catch {}
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewMsg('');
    try {
      await apiRequest(`/api/listings/${id}/reviews`, {
        method: 'POST',
        body: { rating, comment },
      });
      setComment('');
      setReviewMsg(t('reviewPublishedMsg'));
      loadDetail();
    } catch (err) {
      setReviewMsg(err.message);
    }
  };

  const handleWebsiteSave = async (e) => {
    e.preventDefault();
    setWebsiteMsg('');
    try {
      const res = await apiRequest(`/api/listings/${id}/website`, {
        method: 'PATCH',
        body: { website_url: websiteDraft },
      });
      setData((prev) => (prev ? { ...prev, listing: res.listing } : prev));
      setWebsiteDraft(res.listing.website_url || '');
      setEditingWebsite(false);
      setWebsiteMsg(t('websiteLinkSaved'));
    } catch (err) {
      setWebsiteMsg(err.message);
    }
  };

  if (loading) return <div className="container section"><div className="panel">{t('loadingListingDetails')}</div></div>;
  if (error || !data?.listing) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('listingUnavailableTitle')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>{error || t('listingUnavailableDesc')}</p>
          <Link to="/" className="btn btn-primary btn-sm">{t('backToHomepage')}</Link>
        </div>
      </div>
    );
  }

  const { listing, reviews, advertisements, owner_profile: dataOwnerProfile } = data;
  const ownerProfile = dataOwnerProfile || listing.owner_profile || null;
  const rawImages = listing.images?.length ? listing.images : ['/seed-images/hotel-colombo.svg'];
  const images = rawImages.map(assetUrl);
  const displayName = listing.name || tSubCategory(listing.transport_type) || tCat(listing.category)?.label || listing.category.replace(/-/g, ' ');
  const isSriLankaListing = isSriLankaCountry(listing.country);
  const intlConfig = !isSriLankaListing ? getCountryConfig(listing.country) : null;
  const shortLoc = isSriLankaListing
    ? [listing.town, listing.district ? tDistrict(listing.district) : ''].filter(Boolean).join(', ')
    : [listing.town, listing.district, tCountryName(listing.country)].filter(Boolean).join(', ');
  const isOwnerOrAdmin = Boolean(user && (user.role === 'admin' || user.id === listing.owner_id));
  const hasLocationFields = Boolean(listing.province || listing.district || listing.ds_division || listing.town || listing.address);
  const hasContactFields = Boolean(listing.contact_phone || listing.contact_email || listing.whatsapp_number || listing.website_url || isOwnerOrAdmin);
  const hasFacilities = Array.isArray(listing.facilities) && listing.facilities.length > 0;
  const listingCoords = parseMapCoordinates(listing.latitude, listing.longitude);
  const ownerCoords = parseMapCoordinates(ownerProfile?.latitude, ownerProfile?.longitude);
  const hasValidCoordinates =
    (listingCoords.valid && !listingCoords.empty) ||
    (ownerCoords.valid && !ownerCoords.empty);
  const lat = listingCoords.valid && !listingCoords.empty
    ? listingCoords.latitude
    : (ownerCoords.valid && !ownerCoords.empty ? ownerCoords.latitude : null);
  const lon = listingCoords.valid && !listingCoords.empty
    ? listingCoords.longitude
    : (ownerCoords.valid && !ownerCoords.empty ? ownerCoords.longitude : null);
  const googleMapsHref = buildGoogleMapsPlaceUrl(lat, lon, ownerProfile?.google_maps_url || '');
  const directionsHref = buildGoogleMapsDirectionsUrl(lat, lon);
  const osmBbox = hasValidCoordinates
    ? `${lon - 0.015}%2C${lat - 0.012}%2C${lon + 0.015}%2C${lat + 0.012}`
    : '';
  const waHref = listing.whatsapp_number
    ? buildWhatsAppUrl(
        listing.whatsapp_number,
        `Hello ${displayName}, I am viewing your listing on A to Z Tour Guide${shortLoc ? ` (${shortLoc})` : ''} and would like to enquire.`
      )
    : '';

  return (
    <div className="container section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <Link to={`/${listing.category}`} className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} /> {t('backTo')} {tCat(listing.category)?.label || listing.category.replace(/-/g, ' ')}
        </Link>
        <BrandLogo subtitle={t('verifiedListingDetails')} to={null} />
      </div>

      {listing.status !== 'APPROVED' && (
        <div className="alert alert-error">
          {t('listingNotPublicNotice')} <strong>{tStatus(listing.status)}</strong>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20, marginBottom: 24 }}>
        <div className="panel" style={{ padding: 14 }}>
          <div style={{ borderRadius: 14, overflow: 'hidden', height: 320, background: 'var(--media-bg)' }}>
            <button
              type="button"
              className="photo-trigger-btn"
              aria-label={`Open ${displayName} photo ${activeImage + 1} of ${images.length} in fullscreen viewer`}
              data-testid="listing-main-photo-trigger"
              onClick={() =>
                setLightboxState({
                  open: true,
                  images,
                  index: activeImage,
                  title: displayName,
                })
              }
            >
              <img
                src={images[activeImage] || images[0]}
                alt={displayName}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <span className="photo-trigger-hint" aria-hidden="true">
                <Maximize2 size={15} />
              </span>
            </button>
          </div>
          {images.length > 1 && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10, overflowX: 'auto' }}>
              {images.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  style={{
                    width: 84,
                    height: 56,
                    padding: 0,
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: activeImage === idx ? '2px solid var(--green-bright)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    background: 'var(--media-bg)',
                    flexShrink: 0,
                  }}
                >
                  <img src={img} alt={`${displayName} ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-green">{tSubCategory(listing.transport_type) || tCat(listing.category)?.label || listing.category.replace(/-/g, ' ')}</span>
            {listing.is_featured && <span className="badge badge-green">{t('featuredBadge')}</span>}
            {listing.is_deal && <span className="badge badge-amber">{listing.deal_title || t('specialDealBadge')}</span>}
          </div>

          <h1 style={{ margin: 0, fontSize: '1.85rem', lineHeight: 1.15 }}>{displayName}</h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#b45309', fontWeight: 700 }}>
              <Star size={15} fill="#f59e0b" color="#d97706" />
              {Number(listing.rating_avg || 4.8).toFixed(1)} ({listing.review_count} {t('reviewsLabel')})
            </span>
            {shortLoc && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={15} color="#059669" />
                {shortLoc}
              </span>
            )}
            {listing.owner_name && (
              <span style={{ color: 'var(--text-muted)' }}>
                {t('hostedBy')} <strong style={{ color: 'var(--text-secondary)' }}>{listing.owner_name}</strong>
              </span>
            )}
          </div>

          {listing.description && (
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.65 }}>
              {listing.description}
            </p>
          )}

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{t('pricingAvailability')}</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--green-bright)', marginTop: 2 }}>
              {tPrice(listing.price_lkr, listing.price_unit)}
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              {t('availability')}: <strong>{tStatus(listing.availability)}</strong>
            </div>
            {(listing.sub_category || listing.transport_type || (Array.isArray(listing.languages) && listing.languages.length > 0)) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {(listing.sub_category || listing.transport_type) && (
                  <span className="badge badge-green">
                    {tSubCategory(listing.sub_category || listing.transport_type)}
                  </span>
                )}
                {(listing.languages || []).map((lg) => (
                  <span
                    key={lg.code || lg.id}
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      color: '#334155',
                    }}
                  >
                    {tServiceLang(lg.code || lg.name)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {listing.vehicle_specs && Object.keys(listing.vehicle_specs).length > 0 && (
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--green-bright)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>
                {listing.transport_type === 'Van Rentals' ? t('vanSpecsTitle') : t('vehicleSpecsTitle')}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, fontSize: '0.86rem' }}>
                {listing.vehicle_specs.brand && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specBrand')}:</span> <strong>{listing.vehicle_specs.brand}</strong></div>
                )}
                {listing.vehicle_specs.model && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specModel')}:</span> <strong>{listing.vehicle_specs.model}</strong></div>
                )}
                {listing.vehicle_specs.year && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specYear')}:</span> <strong>{listing.vehicle_specs.year}</strong></div>
                )}
                {listing.vehicle_specs.seating_capacity && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specSeats')}:</span> <strong>{listing.vehicle_specs.seating_capacity}</strong></div>
                )}
                {listing.vehicle_specs.fuel_type && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specFuel')}:</span> <strong>{tOption('fuel', listing.vehicle_specs.fuel_type)}</strong></div>
                )}
                {listing.vehicle_specs.transmission && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specTransmission')}:</span> <strong>{tOption('transmission', listing.vehicle_specs.transmission)}</strong></div>
                )}
                {listing.vehicle_specs.air_conditioning !== undefined && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specAc')}:</span> <strong>{listing.vehicle_specs.air_conditioning ? t('yesLabel') : t('noLabel')}</strong></div>
                )}
                {listing.vehicle_specs.driver_included !== undefined && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specDriverIncluded')}:</span> <strong>{listing.vehicle_specs.driver_included ? t('yesLabel') : t('noLabel')}</strong></div>
                )}
                {listing.vehicle_specs.self_drive !== undefined && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specSelfDrive')}:</span> <strong>{listing.vehicle_specs.self_drive ? t('yesLabel') : t('noLabel')}</strong></div>
                )}
                {listing.vehicle_specs.luggage_capacity && (
                  <div><span style={{ color: 'var(--text-muted)' }}>{t('specLuggage')}:</span> <strong>{listing.vehicle_specs.luggage_capacity}</strong></div>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 'auto' }}>
            {listing.bookable && (
              <button type="button" className="btn btn-primary" onClick={() => onBook?.(listing)}>
                <CalendarCheck size={16} /> {t('bookNow')}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => onEnquire?.(listing)}>
              <Send size={16} /> {t('sendEnquiry')}
            </button>
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
                <MessageCircle size={16} /> {t('whatsapp')} ({listing.whatsapp_number})
              </a>
            )}
            {user && (
              <button
                type="button"
                className={`btn ${isFavorite ? 'btn-primary' : 'btn-secondary'}`}
                onClick={toggleFavorite}
              >
                <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
                {isFavorite ? t('savedPlace') : t('savePlace')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 20, marginBottom: 24 }}>
        {(hasLocationFields || hasContactFields || hasFacilities) && (
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>{t('locationContactTitle')}</h3>
            {hasLocationFields && (
              <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', rowGap: 8, fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('country')}:</span>
                <strong>{tCountryName(listing.country || 'Sri Lanka')}</strong>
                {isSriLankaListing ? (
                  <>
                    {listing.province && <><span style={{ color: 'var(--text-muted)' }}>{t('province')}:</span><strong>{tProvince(listing.province)}</strong></>}
                    {listing.district && <><span style={{ color: 'var(--text-muted)' }}>{t('district')}:</span><strong>{tDistrict(listing.district)}</strong></>}
                    {listing.ds_division && <><span style={{ color: 'var(--text-muted)' }}>{t('dsDivision')}:</span><strong>{tDsDivision(listing.ds_division)}</strong></>}
                    {listing.gn_division?.name ? (
                      <>
                        <span style={{ color: 'var(--text-muted)' }}>{t('gsDivision')}:</span>
                        <strong>
                          {tGsDivision(listing.gn_division)}
                          {listing.gn_division.gn_number ? ` (${listing.gn_division.gn_number})` : ''}
                        </strong>
                      </>
                    ) : listing.town ? (
                      <>
                        <span style={{ color: 'var(--text-muted)' }}>{t('townAreaLabel')}:</span>
                        <strong>{listing.town}</strong>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    {(intlConfig?.levels || [
                      { field: 'province', labelKey: 'province' },
                      { field: 'district', labelKey: 'level_City' },
                      { field: 'ds_division', labelKey: 'level_City' },
                      { field: 'town', labelKey: 'level_Area' },
                    ]).map((lvl) => {
                      const val = listing[lvl.field];
                      if (!val) return null;
                      return (
                        <React.Fragment key={lvl.field}>
                          <span style={{ color: 'var(--text-muted)' }}>{t(lvl.labelKey)}:</span>
                          <strong>{val}</strong>
                        </React.Fragment>
                      );
                    })}
                  </>
                )}
                {listing.address && <><span style={{ color: 'var(--text-muted)' }}>{t('addressLabel')}:</span><span>{listing.address}</span></>}
              </div>
            )}

            {hasLocationFields && hasContactFields && (
              <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '16px 0' }} />
            )}

            {hasContactFields && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
                {listing.contact_phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Phone size={15} color="#059669" /> {listing.contact_phone}
                  </span>
                )}
                {listing.contact_email && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Mail size={15} color="#059669" /> {listing.contact_email}
                  </span>
                )}
                {listing.whatsapp_number && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <MessageCircle size={15} color="#15803d" /> {t('whatsapp')}: {listing.whatsapp_number}
                    </span>
                  )}
                  {(listing.website_url || isOwnerOrAdmin) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Globe size={15} color="#059669" />
                          <span>{t('websiteLabel')}: </span>
                          {listing.website_url ? (
                            <a
                              href={listing.website_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: 'var(--green-bright)', textDecoration: 'underline', wordBreak: 'break-all' }}
                            >
                              {listing.website_url}
                            </a>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>{t('notProvidedYet')}</span>
                          )}
                        </span>
                        {isOwnerOrAdmin && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setWebsiteDraft(listing.website_url || '');
                              setWebsiteMsg('');
                              setEditingWebsite((v) => !v);
                            }}
                          >
                            {editingWebsite ? t('cancelBtn') : listing.website_url ? t('editWebLink') : t('addWebLink')}
                          </button>
                        )}
                      </div>
                      {websiteMsg && <div className="alert alert-info" style={{ margin: '4px 0 0' }}>{websiteMsg}</div>}
                      {editingWebsite && (
                        <form onSubmit={handleWebsiteSave} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                          <input
                            className="input"
                            style={{ flex: 1, minWidth: 200 }}
                            placeholder={t('websiteUrlPlaceholder')}
                            value={websiteDraft}
                            onChange={(e) => setWebsiteDraft(e.target.value)}
                          />
                          <button type="submit" className="btn btn-primary btn-sm">{t('saveLink')}</button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

              {hasFacilities && (
                <>
                  <h4 style={{ margin: '18px 0 10px' }}>{t('facilitiesHighlights')}</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(listing.facilities || []).map((f) => (
                      <span key={f} className="badge badge-green">
                        <CheckCircle2 size={12} /> {f}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>{t('locationMapTitle')}</h3>
            {hasValidCoordinates ? (
              <>
                <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-subtle)', height: 260, background: 'var(--media-bg)' }}>
                  <iframe
                    title={`${t('mapOfPrefix')} ${displayName}`}
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${osmBbox}&layer=mapnik&marker=${lat}%2C${lon}`}
                  />
                </div>
                <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('coordinatesLabel')}: {lat.toFixed(4)}, {lon.toFixed(4)} • {t('osmAttribution')}
                </p>
                {(googleMapsHref || directionsHref) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {googleMapsHref && (
                      <a
                        href={googleMapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        data-testid="view-on-google-maps"
                      >
                        <ExternalLink size={14} /> {t('viewOnGoogleMaps')}
                      </a>
                    )}
                    {directionsHref && (
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                        data-testid="get-directions-link"
                      >
                        <Navigation size={14} /> {t('getDirections')}
                      </a>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div
                data-testid="location-coordinates-unavailable"
                style={{
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  minHeight: 140,
                  padding: 18,
                  background: 'var(--surface-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>{t('locationCoordsUnavailable')}</strong>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {t('locationCoordsNote')}
                  {hasLocationFields ? ` (${[tGsDivision(listing.gn_division) || listing.town, listing.ds_division ? tDsDivision(listing.ds_division) : '', listing.district ? tDistrict(listing.district) : '', listing.province ? tProvince(listing.province) : ''].filter(Boolean).join(', ')})` : ''}
                </p>
                {googleMapsHref && (
                  <div style={{ marginTop: 6 }}>
                    <a
                      href={googleMapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                      data-testid="view-on-google-maps"
                    >
                      <ExternalLink size={14} /> {t('viewOnGoogleMaps')}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {ownerProfile && (ownerProfile.business_name || ownerProfile.verified_photos?.length > 0) && (
          <div className="panel" style={{ marginBottom: 24, borderColor: 'var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={18} color="#059669" /> {t('aboutBusinessOwner')}
              </h3>
              {ownerProfile.business_type && (
                <span className="badge badge-green">{tBusinessType(ownerProfile.business_type)}</span>
              )}
            </div>
            {ownerProfile.business_name && (
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>
                {ownerProfile.business_name}
              </div>
            )}
            {(ownerProfile.town || ownerProfile.district || ownerProfile.province) && (
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                {[ownerProfile.town, ownerProfile.ds_division ? tDsDivision(ownerProfile.ds_division) : '', ownerProfile.district ? tDistrict(ownerProfile.district) : '', ownerProfile.province ? tProvince(ownerProfile.province) : ''].filter(Boolean).join(', ')}
              </div>
            )}
            {ownerProfile.business_description && (
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {ownerProfile.business_description}
            </p>
          )}
          {(() => {
            const opMapHref = buildGoogleMapsPlaceUrl(
              ownerProfile.latitude,
              ownerProfile.longitude,
              ownerProfile.google_maps_url || ''
            );
            const opDirHref = buildGoogleMapsDirectionsUrl(ownerProfile.latitude, ownerProfile.longitude);
            if (!opMapHref && !opDirHref) return null;
            return (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {opMapHref && (
                  <a
                    href={opMapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} /> {t('viewOnGoogleMaps')}
                  </a>
                )}
                {opDirHref && (
                  <a
                    href={opDirHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <Navigation size={14} /> {t('getDirections')}
                  </a>
                )}
              </div>
            );
          })()}
          {ownerProfile.verified_photos?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 12, marginTop: 10 }}>
              {ownerProfile.verified_photos.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}_${idx}`}
                  style={{ borderRadius: 12, overflow: 'hidden', height: 180, background: 'var(--media-bg)', border: '1px solid var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    className="photo-trigger-btn"
                    aria-label={`Open ${ownerProfile.business_name || displayName} business photo ${idx + 1} of ${ownerProfile.verified_photos.length} in fullscreen viewer`}
                    onClick={() =>
                      setLightboxState({
                        open: true,
                        images: ownerProfile.verified_photos.map(assetUrl),
                        index: idx,
                        title: ownerProfile.business_name || displayName,
                      })
                    }
                  >
                    <img
                      src={assetUrl(imgUrl)}
                      alt={`${ownerProfile.business_name || displayName} Business Profile ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {advertisements?.length > 0 && (
        <div className="panel" style={{ marginBottom: 24, borderColor: 'var(--border-strong)' }}>
          <h3 style={{ marginTop: 0 }}>{t('activeVerifiedPromotions')}</h3>
          <div className="grid-cards">
            {advertisements.map((ad) => (
              <div key={ad.id} style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <span className="badge badge-amber">{tAdType(ad.ad_type)}</span>
                <h4 style={{ margin: '8px 0 4px' }}>{ad.title}</h4>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{ad.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>{t('travelerReviewsCountTitle')} ({reviews.length})</h3>
        {reviews.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>{t('noReviewsYet')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
            {reviews.map((r) => (
              <div key={r.id} style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong>{r.author_name}</strong>
                  <span style={{ color: '#b45309', fontWeight: 700 }}>{'★'.repeat(r.rating)} ({r.rating}/5)</span>
                </div>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{r.comment}</p>
              </div>
            ))}
          </div>
        )}

        {user ? (
          <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
            <h4 style={{ margin: '6px 0 0' }}>{t('leaveAReview')}</h4>
            {reviewMsg && <div className="alert alert-info">{reviewMsg}</div>}
            <div className="field">
              <label>{t('ratingLabel')}</label>
              <select className="select" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                <option value={5}>{t('rating5')}</option>
                <option value={4}>{t('rating4')}</option>
                <option value={3}>{t('rating3')}</option>
                <option value={2}>{t('rating2')}</option>
                <option value={1}>{t('rating1')}</option>
              </select>
            </div>
            <div className="field">
              <label>{t('yourExperienceLabel')}</label>
              <textarea
                className="textarea"
                placeholder={t('reviewPlaceholder')}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              {t('publishReviewBtn')}
            </button>
          </form>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            <Link to="/login" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>{t('loginToReviewLink')}</Link> {t('loginToReviewSuffix')}
          </p>
        )}
        <PhotoLightbox
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          title={lightboxState.title}
          isOpen={lightboxState.open}
          onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
        />
      </div>
    </div>
  );
}
