import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';
import {
  useTaxonomy,
  MainCategorySelect,
  SubCategorySelect,
  LanguageFilterGroup,
} from '../components/TaxonomyFilters';
import { useLanguage } from '../context/LanguageContext';

function readStateFromSearchParams(sp) {
  const rawLangs = sp.get('languages') || sp.get('language') || '';
  const selectedLangs = rawLangs
    ? rawLangs.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  return {
    q: sp.get('q') || '',
    category: sp.get('category') || 'all',
    subCategory: sp.get('sub_category') || sp.get('transport_type') || 'all',
    languages: selectedLangs,
    sort: sp.get('sort') || 'featured',
    featuredOnly: sp.get('featured') === '1',
    loc: {
      country: sp.get('country') || 'Sri Lanka',
      province: sp.get('province') || '',
      district: sp.get('district') || '',
      ds_division: sp.get('ds_division') || '',
      gs_division: sp.get('gs_division') || '',
      town: sp.get('town') || '',
      listing_id: sp.get('listing_id') || '',
    },
    priceFilter: {
      min_price: sp.get('min_price') || '',
      max_price: sp.get('max_price') || '',
    },
  };
}

export function SearchPage({ onEnquire, onBook }) {
  const { t } = useLanguage();
  const { categories, languages: availableLanguages } = useTaxonomy();
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = readStateFromSearchParams(searchParams);
  const [q, setQ] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [subCategory, setSubCategory] = useState(initial.subCategory);
  const [selectedLanguages, setSelectedLanguages] = useState(initial.languages);
  const [sort, setSort] = useState(initial.sort);
  const [featuredOnly, setFeaturedOnly] = useState(initial.featuredOnly);
  const [loc, setLoc] = useState(initial.loc);
  const [priceFilter, setPriceFilter] = useState(initial.priceFilter);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const lastWrittenQueryRef = useRef(searchParams.toString());

  useEffect(() => {
    const incoming = searchParams.toString();
    if (incoming === lastWrittenQueryRef.current) return;
    lastWrittenQueryRef.current = incoming;
    const parsed = readStateFromSearchParams(searchParams);
    setQ(parsed.q);
    setCategory(parsed.category);
    setSubCategory(parsed.subCategory);
    setSelectedLanguages(parsed.languages);
    setSort(parsed.sort);
    setFeaturedOnly(parsed.featuredOnly);
    setLoc(parsed.loc);
    setPriceFilter(parsed.priceFilter);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setFetchError('');

    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category !== 'all') params.set('category', category);
    if (category !== 'all' && subCategory && subCategory !== 'all') {
      params.set('sub_category', subCategory);
    }
    if (selectedLanguages.length > 0) {
      params.set('languages', selectedLanguages.join(','));
    }
    if (loc.country && loc.country !== 'Sri Lanka') params.set('country', loc.country);
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.gs_division) params.set('gs_division', loc.gs_division);
    if (loc.town) params.set('town', loc.town);
    if (loc.listing_id) params.set('listing_id', loc.listing_id);
    if (priceFilter.min_price !== '') params.set('min_price', priceFilter.min_price);
    if (priceFilter.max_price !== '') params.set('max_price', priceFilter.max_price);
    if (featuredOnly) params.set('featured', '1');
    if (sort) params.set('sort', sort);

    const nextQuery = params.toString();
    lastWrittenQueryRef.current = nextQuery;
    if (nextQuery !== searchParams.toString()) {
      setSearchParams(params, { replace: true });
    }

    const timer = setTimeout(() => {
      const apiParams = new URLSearchParams(nextQuery);
      apiParams.set('country', loc.country || 'Sri Lanka');
      apiRequest(`/api/listings?${apiParams.toString()}`, { signal: controller.signal })
        .then((d) => {
          if (!active) return;
          setListings(d.listings || []);
          setFetchError('');
        })
        .catch((err) => {
          if (!active || err?.name === 'AbortError') return;
          setListings([]);
          setFetchError(err.message || t('searchLoadError'));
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
  }, [q, category, subCategory, selectedLanguages, loc, priceFilter, featuredOnly, sort, searchParams, setSearchParams]);

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <span className="badge badge-green" style={{ marginBottom: 8 }}>
            <Search size={13} /> {t('searchBadge')}
          </span>
          <h1 className="section-title" style={{ fontSize: '1.85rem' }}>{t('searchPageTitle')}</h1>
          <p className="section-sub">
            {t('searchPageSub')}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setQ('');
            setCategory('all');
            setSubCategory('all');
            setSelectedLanguages([]);
            setFeaturedOnly(false);
            setSort('featured');
            setLoc({ country: 'Sri Lanka', province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
            setPriceFilter({ min_price: '', max_price: '' });
          }}
        >
          {t('clearAllFilters')}
        </button>
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field field-wide">
            <label>{t('searchKeywordLabel')}</label>
            <input
              className="input"
              placeholder={t('searchKeywordPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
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
          <div className="field">
            <label>{t('sortBy')}</label>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">{t('sortFeatured')}</option>
              <option value="rating">{t('sortRating')}</option>
              <option value="price_asc">{t('sortPriceAsc')}</option>
              <option value="price_desc">{t('sortPriceDesc')}</option>
              <option value="newest">{t('sortNewest')}</option>
            </select>
          </div>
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

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} />
          {t('showFeaturedOnly')}
        </label>
      </div>

      {fetchError && <div className="alert alert-error">{fetchError}</div>}

      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 14 }}>
        {t('showingCountPrefix')} <strong style={{ color: 'var(--text-primary)' }}>{listings.length}</strong> {t('showingCountSuffix')}
      </p>

      {loading ? (
        <div className="panel">{t('searchingDb')}</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>{t('noMatchingTitle')}</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            {t('noMatchingSub')}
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
