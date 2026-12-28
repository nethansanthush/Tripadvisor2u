import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, CATEGORY_META } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';
import {
  useTaxonomy,
  SubCategorySelect,
  LanguageFilterGroup,
} from '../components/TaxonomyFilters';
import { useLanguage } from '../context/LanguageContext';

export function CategoryPage({ categoryKey, onEnquire, onBook }) {
  const { t, tCat, tAdType } = useLanguage();
  const { categories, languages: availableLanguages } = useTaxonomy();
  const baseMeta = CATEGORY_META[categoryKey] || CATEGORY_META.hotels;
  const meta = tCat(categoryKey) || baseMeta;
  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [subCategory, setSubCategory] = useState('all');
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [loc, setLoc] = useState({ country: 'Sri Lanka', province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
  const [priceFilter, setPriceFilter] = useState({ min_price: '', max_price: '' });

  useEffect(() => {
    setSubCategory('all');
  }, [categoryKey]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    if (categoryKey === 'deals') params.set('deals', '1');
    else params.set('category', categoryKey);
    if (categoryKey !== 'deals' && subCategory && subCategory !== 'all') {
      params.set('sub_category', subCategory);
    }
    if (selectedLanguages.length > 0) {
      params.set('languages', selectedLanguages.join(','));
    }
    if (q.trim()) params.set('q', q.trim());
    params.set('country', loc.country || 'Sri Lanka');
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.gs_division) params.set('gs_division', loc.gs_division);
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
  }, [categoryKey, subCategory, selectedLanguages, q, loc, priceFilter]);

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
            setSubCategory('all');
            setSelectedLanguages([]);
            setLoc({ country: 'Sri Lanka', province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
            setPriceFilter({ min_price: '', max_price: '' });
          }}
        >
          {t('resetFilters')}
        </button>
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field field-wide">
            <label>{t('keywordWithin')} {meta.label}</label>
            <input
              className="input"
              placeholder={t('categorySearchPlaceholderPrefix')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {categoryKey !== 'deals' && (
            <SubCategorySelect
              categories={categories}
              mainCategory={categoryKey}
              value={subCategory}
              onChange={setSubCategory}
            />
          )}
        </div>

        <LanguageFilterGroup
          languages={availableLanguages}
          selected={selectedLanguages}
          onChange={setSelectedLanguages}
        />

        <div style={{ marginTop: 12 }}>
          <LocationCascader value={loc} onChange={setLoc} />
        </div>

        <PriceRangeFilter
          minPrice={priceFilter.min_price}
          maxPrice={priceFilter.max_price}
          onChange={setPriceFilter}
        />
      </div>

      {categoryKey === 'deals' && ads.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h2 className="section-title" style={{ fontSize: '1.2rem', marginBottom: 12 }}>
            {t('dealsPromoHeading')}
          </h2>
          <div className="grid-cards">
            {ads.map((ad) => (
              <div key={ad.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span className="badge badge-green">{tAdType(ad.ad_type)}</span>
                  {ad.discount_text && <span className="badge badge-amber">{ad.discount_text}</span>}
                </div>
                <h3 style={{ margin: 0 }}>{ad.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{ad.description}</p>
                {ad.listing_id && (
                  <Link to={`/listing/${ad.listing_id}`} className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                    {t('viewDealListing')}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="panel">{t('loadingListings')}</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>{t('noCategoryMatchTitle')}</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            {t('noCategoryMatchSub')}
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
