import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Megaphone, Sparkles } from 'lucide-react';
import { assetUrl } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

/**
 * Large responsive horizontal advertisement placement (~1200x300 on desktop).
 * Uses only existing Admin-approved advertisement records; hides or renders an honest empty state otherwise.
 */
export function HorizontalAdBanner({
  ad,
  eyebrow,
  showEmptyState = false,
  testId = 'horizontal-ad-banner',
}) {
  const { t, tAdType, tProvince, tDistrict } = useLanguage();
  const resolvedEyebrow = eyebrow || t('promoEyebrow');
  if (!ad) {
    if (!showEmptyState) return null;
    return (
      <section className="section" style={{ paddingTop: 6, paddingBottom: 14 }} data-testid={testId}>
        <div className="ad-banner-placeholder">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="badge badge-green" style={{ alignSelf: 'flex-start' }}>
              <Megaphone size={12} /> {resolvedEyebrow}
            </span>
            <strong style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>
              {t('adFeaturedSpace')}
            </strong>
            <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {t('adEmptyDesc')}
            </span>
          </div>
          <Link to="/deals" className="btn btn-secondary btn-sm">
            {t('adExploreCurrentDeals')} <ArrowRight size={14} />
          </Link>
        </div>
      </section>
    );
  }

  const targetHref = ad.listing_id ? `/listing/${ad.listing_id}` : '/deals';
  const regionText = [ad.target_province ? tProvince(ad.target_province) : t('islandwide'), ad.target_district ? tDistrict(ad.target_district) : ''].filter(Boolean).join(' • ');
  const imgSrc = assetUrl(ad.banner_image || '/seed-images/ad-banner.svg');

  return (
    <section className="section" style={{ paddingTop: 8, paddingBottom: 16 }} data-testid={testId}>
      <article className="ad-banner-card">
        <div className="ad-banner-media">
          <img src={imgSrc} alt={ad.title} loading="lazy" />
        </div>
        <div className="ad-banner-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-green">
              <Megaphone size={12} /> {ad.ad_type ? tAdType(ad.ad_type) : resolvedEyebrow}
            </span>
            {ad.discount_text && (
              <span className="badge badge-amber">
                <Sparkles size={12} /> {ad.discount_text}
              </span>
            )}
          </div>

          <h2 style={{ margin: 0, fontSize: 'clamp(1.2rem, 2.2vw, 1.65rem)', lineHeight: 1.2, color: 'var(--text-primary)' }}>
            {ad.title}
          </h2>

          {ad.description && (
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.94rem', lineHeight: 1.55, maxWidth: 640 }}>
              {ad.description}
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              <MapPin size={14} color="#059669" />
              {regionText}
            </span>
            <Link to={targetHref} className="btn btn-primary btn-sm">
              {t('adViewOffer')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}

/**
 * Compact responsive featured advertisement cards displayed between homepage directory sections.
 */
export function FeaturedAdCardsRow({ ads = [] }) {
  const { t, tAdType, tProvince, tDistrict } = useLanguage();
  if (!Array.isArray(ads) || ads.length === 0) return null;

  return (
    <section className="section" data-testid="featured-ad-cards-section">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Megaphone size={20} color="#059669" />
            {t('adApprovedTitle')}
          </h2>
          <p className="section-sub">{t('adApprovedSub')}</p>
        </div>
        <Link to="/deals" className="btn btn-secondary btn-sm">
          {t('adViewDeals')} <ArrowRight size={14} />
        </Link>
      </div>

      <div className="ad-mini-grid">
        {ads.map((ad) => {
          const targetHref = ad.listing_id ? `/listing/${ad.listing_id}` : '/deals';
          const imgSrc = assetUrl(ad.banner_image || '/seed-images/ad-banner.svg');
          const regionText = [ad.target_province ? tProvince(ad.target_province) : t('islandwide'), ad.target_district ? tDistrict(ad.target_district) : ''].filter(Boolean).join(' • ');

          return (
            <article key={ad.id} className="ad-mini-card" data-testid="featured-ad-mini-card">
              <div className="ad-mini-media">
                <img src={imgSrc} alt={ad.title} loading="lazy" />
                <div className="card-badges">
                  <span className="badge badge-green">{tAdType(ad.ad_type)}</span>
                  {ad.discount_text && <span className="badge badge-amber">{ad.discount_text}</span>}
                </div>
              </div>
              <div className="ad-mini-body">
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>{ad.title}</h3>
                {ad.description && (
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {ad.description}
                  </p>
                )}
                <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{regionText}</span>
                  <Link to={targetHref} className="btn btn-primary btn-sm">
                    {t('adViewOffer')} <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
