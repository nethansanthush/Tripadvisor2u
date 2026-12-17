import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, CATEGORY_META } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';

export function CategoryPage({ categoryKey, onEnquire, onBook }) {
  const meta = CATEGORY_META[categoryKey] || CATEGORY_META.hotels;
  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
  const [priceFilter, setPriceFilter] = useState({ min_price: '', max_price: '' });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    if (categoryKey === 'deals') params.set('deals', '1');
    else params.set('category', categoryKey);
    if (q.trim()) params.set('q', q.trim());
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.town) params.set('town', loc.town);
    if (loc.listing_id) params.set('listing_id', loc.listing_id);
    if (priceFilter.min_price !== '') params.set('min_price', priceFilter.min_price);
    if (priceFilter.max_price !== '') params.set('max_price', priceFilter.max_price);

    const timer = setTimeout(() => {
      Promise.all([
        apiRequest(`/api/listings?${params.toString()}`, { signal: controller.signal }),
        apiRequest('/api/ads/public', { signal: controller.signal }),
      ])
        .then(([lData, aData]) => {
          if (!active) return;
          setListings(lData.listings || []);
          const filteredAds = (aData.advertisements || []).filter(
            (a) =>
              categoryKey === 'deals' ||
              !a.target_category ||
              a.target_category === categoryKey
          );
          setAds(filteredAds);
        })
        .catch((err) => {
          if (!active || err?.name === 'AbortError') return;
          setListings([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [categoryKey, q, loc, priceFilter]);

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <span className="badge badge-green" style={{ marginBottom: 8 }}>{meta.label}</span>
          <h1 className="section-title" style={{ fontSize: '1.85rem' }}>{meta.title}</h1>
          <p className="section-sub">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setQ('');
            setLoc({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
            setPriceFilter({ min_price: '', max_price: '' });
          }}
        >
          Reset Filters
        </button>
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Keyword Filter within {meta.label}</label>
          <input
            className="input"
            placeholder={`Search ${meta.label.toLowerCase()} by name, area, or feature...`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <LocationCascader value={loc} onChange={setLoc} />

        <PriceRangeFilter
          minPrice={priceFilter.min_price}
          maxPrice={priceFilter.max_price}
          onChange={setPriceFilter}
        />
      </div>

      {categoryKey === 'deals' && ads.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h2 className="section-title" style={{ fontSize: '1.2rem', marginBottom: 12 }}>
            Admin-Approved Promotional Campaigns & Banners
          </h2>
          <div className="grid-cards">
            {ads.map((ad) => (
              <div key={ad.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span className="badge badge-green">{ad.ad_type}</span>
                  {ad.discount_text && <span className="badge badge-amber">{ad.discount_text}</span>}
                </div>
                <h3 style={{ margin: 0 }}>{ad.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{ad.description}</p>
                {ad.listing_id && (
                  <Link to={`/listing/${ad.listing_id}`} className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                    View Deal Listing
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="panel">Loading {meta.label}...</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>No approved {meta.label.toLowerCase()} matched those filters.</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            Try clearing a Town/DS Division filter or exploring another Sri Lankan province.
          </p>
        </div>
      ) : (
        <div className="grid-cards">
          {listings.map((item) => (
            <ListingCard key={item.id} listing={item} onEnquire={onEnquire} onBook={onBook} />
          ))}
        </div>
      )}
    </div>
  );
}
