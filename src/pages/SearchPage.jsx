import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiRequest, TRANSPORT_TYPES } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';

export function SearchPage({ onEnquire, onBook }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [transportType, setTransportType] = useState(searchParams.get('transport_type') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [featuredOnly, setFeaturedOnly] = useState(searchParams.get('featured') === '1');
  const [loc, setLoc] = useState({
    province: searchParams.get('province') || '',
    district: searchParams.get('district') || '',
    ds_division: searchParams.get('ds_division') || '',
    town: searchParams.get('town') || '',
    listing_id: searchParams.get('listing_id') || '',
  });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category !== 'all') params.set('category', category);
    if (category === 'transport' && transportType !== 'all') params.set('transport_type', transportType);
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.town) params.set('town', loc.town);
    if (loc.listing_id) params.set('listing_id', loc.listing_id);
    if (featuredOnly) params.set('featured', '1');
    if (sort) params.set('sort', sort);

    setSearchParams(params, { replace: true });
    apiRequest(`/api/listings?${params.toString()}`)
      .then((d) => setListings(d.listings || []))
      .finally(() => setLoading(false));
  }, [q, category, transportType, loc, featuredOnly, sort, setSearchParams]);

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

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} />
          Show Featured Businesses Only
        </label>
      </div>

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
