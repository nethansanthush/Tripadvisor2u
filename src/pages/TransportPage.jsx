import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Car } from 'lucide-react';
import { apiRequest, TRANSPORT_TYPES } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';

export function TransportPage({ onEnquire, onBook }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || 'all';
  const [selectedType, setSelectedType] = useState(initialType);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', town: '', listing_id: '' });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramType = searchParams.get('type') || 'all';
    setSelectedType(paramType);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ category: 'transport' });
    if (selectedType && selectedType !== 'all') params.set('transport_type', selectedType);
    if (q.trim()) params.set('q', q.trim());
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.town) params.set('town', loc.town);
    if (loc.listing_id) params.set('listing_id', loc.listing_id);

    apiRequest(`/api/listings?${params.toString()}`)
      .then((d) => setListings(d.listings || []))
      .finally(() => setLoading(false));
  }, [selectedType, q, loc]);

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
