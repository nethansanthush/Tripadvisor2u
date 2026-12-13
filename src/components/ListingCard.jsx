import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, MessageCircle, CalendarCheck, Send, Sparkles, Building2 } from 'lucide-react';
import { assetUrl, buildWhatsAppUrl, formatLkr } from '../lib/api';

export function ListingCard({ listing, onEnquire, onBook }) {
  const thumb = assetUrl(listing.images?.[0] || '/seed-images/hotel-colombo.svg');
  const displayName = listing.name || listing.transport_type || listing.category?.replace(/-/g, ' ') || 'Verified Listing';
  const locSummary = [listing.town, listing.district].filter(Boolean).join(', ');
  const subLocSummary = [listing.province, listing.ds_division].filter(Boolean).join(' • ');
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
        <img src={thumb} alt={displayName} loading="lazy" />
        <div className="card-badges">
          <span className="badge badge-green">
            {listing.transport_type || listing.category.replace(/-/g, ' ')}
          </span>
          {listing.is_deal ? (
            <span className="badge badge-amber">
              <Sparkles size={12} /> {listing.deal_discount_percent ? `${listing.deal_discount_percent}% OFF` : 'Special Deal'}
            </span>
          ) : listing.is_featured ? (
            <span className="badge badge-green">Featured</span>
          ) : null}
        </div>
      </div>

      <div className="card-body">
        <div className="card-meta">
          {locSummary ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={13} color="#34d399" />
              {locSummary}
            </span>
          ) : (
            <span />
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#fde68a', fontWeight: 700 }}>
            <Star size={13} fill="#fbbf24" color="#fbbf24" />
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

        {visibleOwnerPhotos.length > 0 && (
          <div
            data-testid="card-owner-profile"
            style={{
              padding: '8px 10px',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.06)',
              border: '1px solid rgba(52, 211, 153, 0.22)',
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
                  color: '#d1fae5',
                  minWidth: 0,
                }}
              >
                <Building2 size={12} color="#34d399" style={{ flexShrink: 0 }} />
                <span>{ownerProfile?.business_name || 'Verified Business Owner'}</span>
              </span>
              {ownerProfile?.business_type && (
                <span className="badge badge-green" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                  {ownerProfile.business_type}
                </span>
              )}
            </div>
            {(ownerProfile?.town || ownerProfile?.district) && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {[ownerProfile.town, ownerProfile.district].filter(Boolean).join(', ')}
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
                    border: '1px solid rgba(52, 211, 153, 0.25)',
                    background: '#040d08',
                  }}
                >
                  <img
                    src={assetUrl(photoUrl)}
                    alt={`${ownerProfile?.business_name || displayName} profile ${idx + 1}`}
                    loading="lazy"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card-price">
          {formatLkr(listing.price_lkr, listing.price_unit)}
        </div>

        <div className="card-actions">
          <Link to={`/listing/${listing.id}`} className="btn btn-secondary btn-sm">
            View Details
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onEnquire?.(listing)}
          >
            <Send size={13} /> Enquire
          </button>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-sm"
            >
              <MessageCircle size={13} /> WhatsApp
            </a>
          )}
          {listing.bookable && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onBook?.(listing)}
            >
              <CalendarCheck size={13} /> Book
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
