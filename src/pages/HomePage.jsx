import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Compass, Sparkles, Star, ArrowRight, ShieldCheck, Building2, MapPin } from 'lucide-react';
import { apiRequest, assetUrl, TRANSPORT_TYPES } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { HorizontalAdBanner, FeaturedAdCardsRow } from '../components/AdvertisementSlots';
import {
  HeroBackgroundSlideshow,
  HeroSlideIndicators,
  HERO_SLIDES,
  HERO_SLIDE_INTERVAL_MS,
} from '../components/HeroBackgroundSlideshow';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { BUDGET_PRESETS, formatRs } from '../components/PriceRangeFilter';
import {
  useTaxonomy,
  MainCategorySelect,
  SubCategorySelect,
  LanguageFilterGroup,
} from '../components/TaxonomyFilters';

const POPULAR_DESTINATIONS = [
  { name: 'Nugegoda & Kotte', province: 'Western', district: 'Colombo', ds_division: 'Sri Jayawardenepura Kotte', town: 'Nugegoda', tag: 'Wetland Retreats & Dining' },
  { name: 'Colombo City', province: 'Western', district: 'Colombo', ds_division: 'Colombo', town: '', tag: 'Executive Stays & Heritage' },
  { name: 'Galle Fort', province: 'Southern', district: 'Galle', ds_division: 'Galle', town: 'Fort', tag: 'Dutch Ramparts & Villas' },
  { name: 'Ella Highlands', province: 'Uva', district: 'Badulla', ds_division: 'Ella', town: '', tag: 'Nine Arch & Misty Tea' },
  { name: 'Sigiriya & Dambulla', province: 'Central', district: 'Matale', ds_division: 'Dambulla', town: '', tag: 'UNESCO Rock Fortress' },
  { name: 'Kandy Royal City', province: 'Central', district: 'Kandy', ds_division: 'Kandy', town: 'Kandy', tag: 'Temple of the Tooth' },
  { name: 'Yala & Mirissa', province: 'Southern', district: '', ds_division: '', town: '', tag: 'Leopard Safaris & Whales' },
  { name: 'Nuwara Eliya', province: 'Central', district: 'Nuwara Eliya', ds_division: 'Nuwara Eliya', town: '', tag: 'Tea Estates & Cool Hills' },
];

export function HomePage({ onEnquire, onBook }) {
  const navigate = useNavigate();
  const { categories, languages: availableLanguages } = useTaxonomy();
  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [featuredPartners, setFeaturedPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [subCategory, setSubCategory] = useState('all');
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [budgetPreset, setBudgetPreset] = useState('');
  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
  const [activeSlide, setActiveSlide] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [partnerLightbox, setPartnerLightbox] = useState({ open: false, images: [], index: 0, title: '' });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setPrefersReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener?.('change', syncMotion);
    return () => mq.removeEventListener?.('change', syncMotion);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || HERO_SLIDES.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    Promise.all([
      apiRequest('/api/listings'),
      apiRequest('/api/ads/public'),
      apiRequest('/api/owner-profiles/featured').catch(() => ({ featured_owners: [] })),
    ])
      .then(([lData, aData, fData]) => {
        setListings(lData.listings || []);
        setAds(aData.advertisements || []);
        setFeaturedPartners(fData.featured_owners || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (loc.listing_id) {
      navigate(`/listing/${loc.listing_id}`);
      return;
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category !== 'all') params.set('category', category);
    if (category !== 'all' && subCategory && subCategory !== 'all') params.set('sub_category', subCategory);
    if (selectedLanguages.length > 0) params.set('languages', selectedLanguages.join(','));
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.gs_division) params.set('gs_division', loc.gs_division);
    if (loc.town) params.set('town', loc.town);
    const chosenBudget = BUDGET_PRESETS.find((b) => b.key === budgetPreset);
    if (chosenBudget) {
      params.set('min_price', String(chosenBudget.min));
      params.set('max_price', String(chosenBudget.max));
    }
    navigate(`/search?${params.toString()}`);
  };

  const byCategory = (cat) => listings.filter((l) => l.category === cat).slice(0, 4);
  const deals = listings.filter((l) => l.is_deal).slice(0, 4);
  const highlyRated = [...listings].sort((a, b) => (b.rating_avg || 0) - (a.rating_avg || 0)).slice(0, 4);

  const renderSection = (title, sub, linkTo, items, badgeIcon = null) => (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {badgeIcon}
            {title}
          </h2>
          <p className="section-sub">{sub}</p>
        </div>
        <Link to={linkTo} className="btn btn-secondary btn-sm">
          Explore All <ArrowRight size={14} />
        </Link>
      </div>
      {loading ? (
        <div className="panel">Loading Sri Lankan listings...</div>
      ) : (
        <div className="grid-cards">
          {items.map((item) => (
            <ListingCard key={item.id} listing={item} onEnquire={onEnquire} onBook={onBook} />
          ))}
        </div>
      )}
    </section>
  );

  const validFeaturedPartners = featuredPartners.filter(
    (partner) =>
      partner &&
      partner.primary_listing_id &&
      (partner.business_name || (Array.isArray(partner.verified_photos) && partner.verified_photos.length > 0))
  );

  return (
    <div className="container">
      <section className="hero">
        <div className="hero-card hero-card--slideshow">
          <HeroBackgroundSlideshow activeIndex={activeSlide} onSelectSlide={setActiveSlide} />
          <div className="hero-content-layer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 18 }}>
              <div className="hero-brand-pill">
                <BrandLogo size="lg" subtitle="Discover Serendib • Original Sri Lankan Tourism" />
              </div>
              <span className="badge badge-green">
                <ShieldCheck size={14} /> Admin-Verified Sri Lankan Businesses
              </span>
            </div>

            <h1 className="hero-headline">
              Explore Sri Lanka’s Finest Hotels, Heritage Places, Transport & Curated Tours
            </h1>
            <p className="hero-lead">
              Filter seamlessly from Province to District, DS Division, and GS Division—explore stays, curated tours,
              and licensed transport by category, language, and budget, or connect directly on WhatsApp.
            </p>

            <form onSubmit={handleSearchSubmit} className="panel hero-search-form">
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field field-wide">
                  <label>Search Hotels, Places, Transport, Tours, GS Divisions or Businesses</label>
                  <input
                    className="input"
                    placeholder="Try: Nugegoda, Sigiriya, Van Rental, Yala Safari, Galle Fort..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <MainCategorySelect
                  categories={categories}
                  value={category}
                  onChange={(nextCat) => {
                    setCategory(nextCat);
                    setSubCategory('all');
                  }}
                />
                <SubCategorySelect
                  categories={categories}
                  mainCategory={category}
                  value={subCategory}
                  onChange={setSubCategory}
                />
                <LanguageFilterGroup
                  languages={availableLanguages}
                  selected={selectedLanguages}
                  onChange={setSelectedLanguages}
                  label="Language"
                  mode="select"
                />
                <div className="field">
                  <label>Budget (Rs.)</label>
                  <select
                    className="select"
                    value={budgetPreset}
                    data-testid="hero-budget-select"
                    onChange={(e) => setBudgetPreset(e.target.value)}
                  >
                    <option value="">Any Budget (Rs. 500 – Rs. 1,000,000)</option>
                    {BUDGET_PRESETS.map((b) => (
                      <option key={b.key} value={b.key}>
                        {b.label} ({b.hint})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <LocationCascader value={loc} onChange={setLoc} compact />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Cascading hierarchy: Sri Lanka → Province → District → DS Division → GS Division (Grama Niladhari Division) → Place
                </span>
                <button type="submit" className="btn btn-primary">
                  <Search size={16} /> Search Sri Lanka
                </button>
              </div>
            </form>

            <HeroSlideIndicators activeIndex={activeSlide} onSelectSlide={setActiveSlide} />
          </div>
        </div>
      </section>

      <HorizontalAdBanner
        ad={ads[0] || null}
        eyebrow="Featured Sri Lanka Promotion"
        showEmptyState
        testId="top-horizontal-ad-banner"
      />

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Compass size={20} color="#059669" /> Popular Destinations in Sri Lanka
            </h2>
            <p className="section-sub">Jump directly to curated listings in top provinces, towns, and heritage hubs</p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
          {POPULAR_DESTINATIONS.map((d) => {
            const p = new URLSearchParams();
            if (d.province) p.set('province', d.province);
            if (d.district) p.set('district', d.district);
            if (d.ds_division) p.set('ds_division', d.ds_division);
            if (d.town) p.set('town', d.town);

            return (
              <Link
                key={d.name}
                to={`/search?${p.toString()}`}
                className="panel"
                style={{ padding: 16, transition: 'border-color 0.2s, box-shadow 0.2s', display: 'flex', flexDirection: 'column', gap: 4 }}
              >
                <span style={{ fontSize: '0.72rem', color: 'var(--green-bright)', fontWeight: 700, textTransform: 'uppercase' }}>
                  {d.province}
                </span>
                <strong style={{ fontSize: '1.02rem' }}>{d.name}</strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{d.tag}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {validFeaturedPartners.length > 0 && (
        <section className="section" data-testid="featured-business-partners-section">
          <div className="section-head">
            <div>
              <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={20} color="#059669" />
                Featured Business Partners
              </h2>
              <p className="section-sub">
                Admin-featured approved Sri Lankan business owners and verified partner profiles
              </p>
            </div>
          </div>
          <div className="grid-cards">
            {validFeaturedPartners.map((partner) => {
              const locParts = [
                partner.province,
                partner.district,
                partner.ds_division,
                partner.town,
              ].filter(Boolean);
              const visiblePhotos = Array.isArray(partner.verified_photos)
                ? partner.verified_photos
                : [];

              return (
                <article key={partner.id} className="listing-card" data-testid="featured-partner-card">
                  <div className="card-body">
                    <div className="card-meta" style={{ flexWrap: 'wrap' }}>
                      <span className="badge badge-green">
                        <Sparkles size={12} /> Featured Partner
                      </span>
                      {partner.business_type && (
                        <span className="badge" style={{ fontSize: '0.7rem' }}>
                          {partner.business_type}
                        </span>
                      )}
                    </div>

                    <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Building2 size={16} color="#059669" style={{ flexShrink: 0 }} />
                      <span>{partner.business_name}</span>
                    </h3>

                    {locParts.length > 0 && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: '0.78rem',
                          color: 'var(--text-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <MapPin size={13} color="#059669" style={{ flexShrink: 0 }} />
                        <span>{locParts.join(' • ')}</span>
                      </p>
                    )}

                    {partner.business_description && (
                      <p className="card-desc">{partner.business_description}</p>
                    )}

                    {visiblePhotos.length > 0 && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: `repeat(${Math.min(visiblePhotos.length, 3)}, minmax(0, 1fr))`,
                          gap: 6,
                          marginTop: 4,
                        }}
                      >
                        {visiblePhotos.slice(0, 3).map((photoUrl, idx) => (
                          <div
                            key={`${photoUrl}_${idx}`}
                            style={{
                              height: 76,
                              borderRadius: 8,
                              overflow: 'hidden',
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--media-bg)',
                            }}
                          >
                            <button
                              type="button"
                              className="photo-trigger-btn"
                              aria-label={`View ${partner.business_name} profile photo ${idx + 1}`}
                              onClick={() =>
                                setPartnerLightbox({
                                  open: true,
                                  images: visiblePhotos.slice(0, 3).map(assetUrl),
                                  index: idx,
                                  title: partner.business_name || 'Featured Business Partner',
                                })
                              }
                            >
                              <img
                                src={assetUrl(photoUrl)}
                                alt={`${partner.business_name} profile ${idx + 1}`}
                                loading="lazy"
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {partner.primary_listing_id && (
                      <div className="card-actions" style={{ marginTop: 'auto' }}>
                        <Link
                          to={`/listing/${partner.primary_listing_id}`}
                          className="btn btn-primary btn-sm"
                        >
                          View Listings <ArrowRight size={13} />
                        </Link>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {renderSection('Recommended Hotels', 'Boutique lakeside pavilions, mountain chalets & heritage villas', '/hotels', byCategory('hotels'))}
      {renderSection('Restaurants', 'Authentic Sri Lankan spice verandahs, seafood decks & royal cuisine', '/restaurants', byCategory('restaurants'))}

      <FeaturedAdCardsRow ads={ads.slice(0, 3)} />

      {renderSection('Things to Do', 'Dawn leopard safaris, ethical whale voyages & highland tea trails', '/things-to-do', byCategory('things-to-do'))}
      {renderSection('Attractions / Places', 'UNESCO citadels, sacred temples & coastal Dutch forts', '/attractions', byCategory('attractions'))}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="section-title">Islandwide Transport & Vehicle Hire</h2>
            <p className="section-sub">Dedicated transport marketplace covering every travel style across Sri Lanka</p>
          </div>
          <Link to="/transport" className="btn btn-primary btn-sm">
            Open Transport Hub <ArrowRight size={14} />
          </Link>
        </div>
        <div className="pill-tabs" style={{ marginBottom: 16 }}>
          {TRANSPORT_TYPES.map((t) => (
            <Link key={t} to={`/transport?type=${encodeURIComponent(t)}`} className="pill-tab">
              {t}
            </Link>
          ))}
        </div>
        <div className="grid-cards">
          {byCategory('transport').map((item) => (
            <ListingCard key={item.id} listing={item} onEnquire={onEnquire} onBook={onBook} />
          ))}
        </div>
      </section>

      {ads.length >= 2 && (
        <HorizontalAdBanner
          ad={ads[1]}
          eyebrow="Featured Islandwide Partner"
          showEmptyState={false}
          testId="lower-horizontal-ad-banner"
        />
      )}

      {renderSection('Curated Tours', 'Scenic rail journeys & heritage circuits across provinces', '/tours', byCategory('tours'))}
      {renderSection('Special Deals', 'Verified discounts & seasonal Sri Lankan travel packages', '/deals', deals, <Sparkles size={20} color="#d97706" />)}
      {renderSection('Highly Rated Listings', 'Top-reviewed stays, tours, transport & attractions', '/search?sort=rating', highlyRated, <Star size={20} color="#d97706" />)}

      <PhotoLightbox
        images={partnerLightbox.images}
        initialIndex={partnerLightbox.index}
        title={partnerLightbox.title}
        isOpen={partnerLightbox.open}
        onClose={() => setPartnerLightbox((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
