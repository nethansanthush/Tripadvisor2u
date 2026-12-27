import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Car } from 'lucide-react';
import { apiRequest, TRANSPORT_TYPES } from '../lib/api';
import { LocationCascader } from '../components/LocationCascader';
import { ListingCard } from '../components/ListingCard';
import { PriceRangeFilter } from '../components/PriceRangeFilter';
import { useTaxonomy, LanguageFilterGroup } from '../components/TaxonomyFilters';

export function TransportPage({ onEnquire, onBook }) {
  const { categories, languages: availableLanguages } = useTaxonomy();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('sub_category') || searchParams.get('type') || 'all';
  const [selectedType, setSelectedType] = useState(initialType);
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
  const [priceFilter, setPriceFilter] = useState({ min_price: '', max_price: '' });
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  const transportSubCategories = categories.find((c) => c.key === 'transport')?.sub_categories || [];
  const transportFilterTabs = transportSubCategories.length > 0
    ? transportSubCategories.map((sc) => sc.name)
    : TRANSPORT_TYPES;

  useEffect(() => {
    const paramType = searchParams.get('sub_category') || searchParams.get('type') || 'all';
    setSelectedType(paramType);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ category: 'transport' });
    if (selectedType && selectedType !== 'all') params.set('sub_category', selectedType);
    if (selectedLanguages.length > 0) params.set('languages', selectedLanguages.join(','));
    if (q.trim()) params.set('q', q.trim());
    if (loc.province) params.set('province', loc.province);
    if (loc.district) params.set('district', loc.district);
    if (loc.ds_division) params.set('ds_division', loc.ds_division);
    if (loc.gs_division) params.set('gs_division', loc.gs_division);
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
  }, [selectedType, selectedLanguages, q, loc, priceFilter]);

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
            Bike Rentals, Car Rentals, Van Rentals, Driver Services, Vehicle + Driver, Guide Options & Private Vehicles.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            chooseType('all');
            setSelectedLanguages([]);
            setQ('');
            setLoc({ province: '', district: '', ds_division: '', gs_division: '', town: '', listing_id: '' });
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
        {transportFilterTabs.map((type) => (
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
            placeholder="Try: Colombo, BIA Airport, KDH Van, Scooter, Chauffeur..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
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

      {loading ? (
        <div className="panel">Loading Sri Lankan transport fleet...</div>
      ) : listings.length === 0 ? (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>No transport options matched your selection.</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
            Switch transport sub-category, language, or broaden your Province/District filter.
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
