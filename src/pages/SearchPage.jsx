import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiRequest, TRANSPORT_TYPES } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';

function readStateFromSearchParams(sp) {
  return {
    q: sp.get('q') || '',
    category: sp.get('category') || 'all',
    transportType: sp.get('transport_type') || 'all',
    sort: sp.get('sort') || 'featured',
    featuredOnly: sp.get('featured') === '1',
    loc: {
      province: sp.get('province') || '',
      district: sp.get('district') || '',
      ds_division: sp.get('ds_division') || '',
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
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = readStateFromSearchParams(searchParams);
  const [q, setQ] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [transportType, setTransportType] = useState(initial.transportType);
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
    setTransportType(parsed.transportType);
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
    if (category === 'transport' && transportType !== 'all') params.set('transport_type', transportType);
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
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
      apiRequest(`/api/listings?${nextQuery}`, { signal: controller.signal })
        .then((d) => {
          if (!active) return;
          setListings(d.listings || []);
          setFetchError('');
        })
        .catch((err) => {
          if (!active || err?.name === 'AbortError') return;
          setListings([]);
          setFetchError(err.message || 'Unable to load filtered listings.');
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
  }, [q, category, transportType, loc, priceFilter, featuredOnly, sort, searchParams, setSearchParams]);

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <span className="badge badge-green" style={{ marginBottom: 8 }}>
            <Search size={13} /> Global Sri Lanka Search
          </span>
          <h1 className="section-title" style={{ fontSize: '1.85rem' }}>Search All Places, Stays & Services</h1>
          <p className="section-sub">
            Search across Hotels, Restaurants, Attractions, Things to Do, Transport, Tours, Destinations, Towns & Businesses.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setQ('');
            setCategory('all');
            setTransportType('all');
            setFeaturedOnly(false);
            setSort('featured');
            setLoc({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
            setPriceFilter({ min_price: '', max_price: '' });
          }}
        >
          Clear All Filters
        </button>
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field field-wide">
            <label>Search Keyword (Name, Town, Area, Destination, Business)</label>
            <input
              className="input"
              placeholder="e.g., Nugegoda, Galle Fort, Sigiriya, Van, Safari..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Category</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All Categories</option>
              <option value="hotels">Hotels</option>
              <option value="restaurants">Restaurants</option>
              <option value="things-to-do">Things to Do</option>
              <option value="attractions">Attractions / Places</option>
              <option value="transport">Transport</option>
              <option value="tours">Tours</option>
            </select>
          </div>
          {category === 'transport' && (
            <div className="field">
              <label>Transport Sub-Type</label>
              <select className="select" value={transportType} onChange={(e) => setTransportType(e.target.value)}>
                <option value="all">All Transport Types</option>
                {TRANSPORT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label>Sort By</label>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured & Top Rated</option>
              <option value="rating">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Added</option>
            </select>
          </div>
        </div>

        <LocationCascader value={loc} onChange={setLoc} />

        <PriceRangeFilter
          minPrice={priceFilter.min_price}
          maxPrice={priceFilter.max_price}
          onChange={setPriceFilter}
        />

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} />
          Show Featured Businesses Only
        </label>
      </div>

      {fetchError && <div className="alert alert-error">{fetchError}</div>}

      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 14 }}>
        Showing <strong style={{ color: 'var(--text-primary)' }}>{listings.length}</strong> approved Sri Lankan listings
      </p>

      {loading ? (
        <div className="panel">Searching database...</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>No matching approved listings found.</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            Try removing one of the location filters or adjusting your search query.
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
