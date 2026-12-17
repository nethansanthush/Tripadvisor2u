import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Car } from 'lucide-react';
import { apiRequest, TRANSPORT_TYPES } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';

export function TransportPage({ onEnquire, onBook }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || 'all';
  const [selectedType, setSelectedType] = useState(initialType);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
  const [priceFilter, setPriceFilter] = useState({ min_price: '', max_price: '' });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramType = searchParams.get('type') || 'all';
    setSelectedType(paramType);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ category: 'transport' });
    if (selectedType && selectedType !== 'all') params.set('transport_type', selectedType);
    if (q.trim()) params.set('q', q.trim());
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.town) params.set('town', loc.town);
    if (loc.listing_id) params.set('listing_id', loc.listing_id);
    if (priceFilter.min_price !== '') params.set('min_price', priceFilter.min_price);
    if (priceFilter.max_price !== '') params.set('max_price', priceFilter.max_price);

    const timer = setTimeout(() => {
      apiRequest(`/api/listings?${params.toString()}`, { signal: controller.signal })
        .then((d) => {
          if (!active) return;
          setListings(d.listings || []);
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
  }, [selectedType, q, loc, priceFilter]);

  const chooseType = (type) => {
    setSelectedType(type);
    if (type === 'all') setSearchParams({});
    else setSearchParams({ type });
  };

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <span className="badge badge-green" style={{ marginBottom: 8 }}>
            <Car size={13} /> Sri Lanka Transport Hub
          </span>
          <h1 className="section-title" style={{ fontSize: '1.85rem' }}>
            Islandwide Transport, Rentals & Chauffeur Services
          </h1>
          <p className="section-sub">
            Bike Rentals, Car Rentals, Van Rentals, Driver Services, Airport Transfers, Tourist Transport & Private Vehicles.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            chooseType('all');
            setQ('');
            setLoc({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
            setPriceFilter({ min_price: '', max_price: '' });
          }}
        >
          Show All Transport
        </button>
      </div>

      <div className="pill-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`pill-tab ${selectedType === 'all' ? 'active' : ''}`}
          onClick={() => chooseType('all')}
        >
          All Transport Types
        </button>
        {TRANSPORT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            className={`pill-tab ${selectedType === type ? 'active' : ''}`}
            onClick={() => chooseType(type)}
          >
            {type}
          </button>
        ))}
      </div>

      <div className="panel" style={{ marginBottom: 22 }}>
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Search Vehicles, Drivers, Airport Pickup or Location</label>
          <input
            className="input"
            placeholder="Try: Nugegoda, BIA Airport, KDH Van, Scooter, Chauffeur..."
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

      {loading ? (
        <div className="panel">Loading Sri Lankan transport fleet...</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>No transport options matched your selection.</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            Switch transport category or broaden your Province/District filter.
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
