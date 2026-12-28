import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, MessageCircle, CalendarCheck, Send, Sparkles, Building2 } from 'lucide-react';
import { assetUrl, buildWhatsAppUrl } from '../lib/api';
import { PhotoLightbox } from './PhotoLightbox';
import { useLanguage } from '../context/LanguageContext';
import { isSriLankaCountry } from '../../shared/destinations';

export function ListingCard({ listing, onEnquire, onBook }) {
  const { t, tCat, tSubCategory, tServiceLang, tBusinessType, tProvince, tDistrict, tDsDivision, tGsDivision, tCountryName, tPrice } = useLanguage();
  const rawGallery = Array.isArray(listing.images) && listing.images.length > 0
    ? listing.images
    : ['/seed-images/hotel-colombo.svg'];
  const galleryUrls = rawGallery.map(assetUrl);
  const thumb = galleryUrls[0];
  const [lightboxState, setLightboxState] = useState({ open: false, images: [], index: 0, title: '' });
  const displayName = listing.name || tSubCategory(listing.transport_type) || tCat(listing.category)?.label || t('verifiedListingFallback');
  const isSriLanka = isSriLankaCountry(listing.country);
  const subLocSummary = isSriLanka
    ? [listing.province ? tProvince(listing.province) : '', listing.ds_division ? tDsDivision(listing.ds_division) : ''].filter(Boolean).join(' • ')
    : [listing.country ? tCountryName(listing.country) : '', listing.province, listing.ds_division].filter(Boolean).join(' • ');
  const finalLocLabel = isSriLanka ? (tGsDivision(listing.gn_division) || listing.town) : listing.town;
  const locSummary = [
    finalLocLabel,
    isSriLanka ? (listing.district ? tDistrict(listing.district) : '') : listing.district,
  ].filter(Boolean).join(', ');
  const supportedLangs = Array.isArray(listing.languages) ? listing.languages : [];
  const ownerProfile = listing.owner_profile;
  const visibleOwnerPhotos = Array.isArray(ownerProfile?.verified_photos)
    ? ownerProfile.verified_photos
    : [];
  const waHref = listing.whatsapp_number
    ? buildWhatsAppUrl(
        listing.whatsapp_number,
        `Hello ${displayName}, I saw your listing on A to Z Tour Guide${locSummary ? ` (${locSummary})` : ''} and would like more details.`
      )
    : '';

  return (
    <article className="listing-card">
      <div className="card-media">
        <button
          type="button"
          className="photo-trigger-btn"
          aria-label={`${t('viewPhotosFor')} ${displayName}`}
          onClick={() =>
            setLightboxState({
              open: true,
              images: galleryUrls,
              index: 0,
              title: displayName,
            })
          }
        >
          <img src={thumb} alt={displayName} loading="lazy" />
        </button>
        <div className="card-badges">
          <span className="badge badge-green">
            {tSubCategory(listing.sub_category || listing.transport_type) || tCat(listing.category)?.label || listing.category.replace(/-/g, ' ')}
          </span>
          {listing.is_deal ? (
            <span className="badge badge-amber">
              <Sparkles size={12} /> {listing.deal_discount_percent ? `${listing.deal_discount_percent}% ${t('offSuffix')}` : t('specialDealBadge')}
            </span>
          ) : listing.is_featured ? (
            <span className="badge badge-green">{t('featuredBadge')}</span>
          ) : null}
        </div>
      </div>

      <div className="card-body">
        <div className="card-meta">
          {locSummary ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={13} color="#059669" />
              {locSummary}
            </span>
          ) : (
            <span />
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#b45309', fontWeight: 700 }}>
            <Star size={13} fill="#f59e0b" color="#d97706" />
            {Number(listing.rating_avg || 4.8).toFixed(1)} ({listing.review_count || 0})
          </span>
        </div>

        <h3 className="card-title">{displayName}</h3>
        {subLocSummary && (
          <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {subLocSummary}
          </p>
        )}
        {listing.short_description && <p className="card-desc">{listing.short_description}</p>}

        {supportedLangs.length > 0 && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {supportedLangs.map((lg) => (
              <span
                key={lg.code || lg.id}
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  padding: '2px 7px',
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

        {visibleOwnerPhotos.length > 0 && (
          <div
            data-testid="card-owner-profile"
            style={{
              padding: '8px 10px',
              borderRadius: 10,
              background: '#f0fdf4',
              border: '1px solid #a7f3d0',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#065f46',
                  minWidth: 0,
                }}
              >
                <Building2 size={12} color="#059669" style={{ flexShrink: 0 }} />
                <span>{ownerProfile?.business_name || t('verifiedBusinessOwnerFallback')}</span>
              </span>
              {ownerProfile?.business_type && (
                <span className="badge badge-green" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                  {tBusinessType(ownerProfile.business_type)}
                </span>
              )}
            </div>
            {(ownerProfile?.town || ownerProfile?.district) && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {[ownerProfile.town, ownerProfile.district ? tDistrict(ownerProfile.district) : ''].filter(Boolean).join(', ')}
              </div>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(visibleOwnerPhotos.length, 3)}, minmax(0, 1fr))`,
                gap: 6,
              }}
            >
              {visibleOwnerPhotos.slice(0, 3).map((photoUrl, idx) => (
                <div
                  key={`${photoUrl}_${idx}`}
                  style={{
                    height: 54,
                    borderRadius: 7,
                    overflow: 'hidden',
                    border: '1px solid #a7f3d0',
                    background: 'var(--media-bg)',
                  }}
                >
                  <button
                    type="button"
                    className="photo-trigger-btn"
                    aria-label={`${t('viewPhotosFor')} ${ownerProfile?.business_name || displayName} ${t('viewProfilePhoto')} ${idx + 1}`}
                    onClick={() =>
                      setLightboxState({
                        open: true,
                        images: visibleOwnerPhotos.map(assetUrl),
                        index: idx,
                        title: ownerProfile?.business_name || displayName,
                      })
                    }
                  >
                    <img
                      src={assetUrl(photoUrl)}
                      alt={`${ownerProfile?.business_name || displayName} profile ${idx + 1}`}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card-price">
          {tPrice(listing.price_lkr, listing.price_unit)}
        </div>

        <div className="card-actions">
          <Link to={`/listing/${listing.id}`} className="btn btn-secondary btn-sm">
            {t('viewDetails')}
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onEnquire?.(listing)}
          >
            <Send size={13} /> {t('enquire')}
          </button>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-sm"
            >
              <MessageCircle size={13} /> {t('whatsapp')}
            </a>
          )}
          {listing.bookable && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onBook?.(listing)}
            >
              <CalendarCheck size={13} /> {t('book')}
            </button>
          )}
        </div>
      </div>

      <PhotoLightbox
        images={lightboxState.images}
        initialIndex={lightboxState.index}
        title={lightboxState.title}
        isOpen={lightboxState.open}
        onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
      />
    </article>
  );
}
