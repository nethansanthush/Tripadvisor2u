import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export function LocationCascader({
  value,
  onChange,
  includeSpecificPlace = true,
  showDsAndTown = true,
  compact = false,
  required = false,
}) {
  const [tree, setTree] = useState(null);
  const [matchingPlaces, setMatchingPlaces] = useState([]);

  useEffect(() => {
    apiRequest('/api/locations')
      .then((data) => setTree(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!includeSpecificPlace) return;
    const params = new URLSearchParams();
    if (value.province) params.set('province', value.province);
    if (value.district) params.set('district', value.district);
    if (value.ds_division) params.set('ds_division', value.ds_division);
    if (value.town) params.set('town', value.town);

    apiRequest(`/api/listings?${params.toString()}`)
      .then((d) => setMatchingPlaces(d.listings || []))
      .catch(() => setMatchingPlaces([]));
  }, [includeSpecificPlace, value.province, value.district, value.ds_division, value.town]);

  const provinces = tree?.provinces || [];
  const selectedProvinceObj = provinces.find((p) => p.name === value.province);
  const districts = selectedProvinceObj?.districts || [];
  const selectedDistrictObj = districts.find((d) => d.name === value.district);
  const dsDivisions = selectedDistrictObj?.dsDivisions || [];
  const selectedDsObj = dsDivisions.find((ds) => ds.name === value.ds_division);
  const towns = selectedDsObj?.towns || [];

  const hasLegacyProvince = Boolean(value.province) && !provinces.some((p) => p.name === value.province);
  const hasLegacyDistrict = Boolean(value.district) && !districts.some((d) => d.name === value.district);
  const hasLegacyDs = Boolean(value.ds_division) && !dsDivisions.some((ds) => ds.name === value.ds_division);
  const hasLegacyTown = Boolean(value.town) && !towns.includes(value.town);

  const updateField = (field, nextVal) => {
    if (field === 'province') {
      onChange({ ...value, province: nextVal, district: '', ds_division: '', town: '', listing_id: '' });
    } else if (field === 'district') {
      onChange({ ...value, district: nextVal, ds_division: '', town: '', listing_id: '' });
    } else if (field === 'ds_division') {
      onChange({ ...value, ds_division: nextVal, town: '', listing_id: '' });
    } else if (field === 'town') {
      onChange({ ...value, town: nextVal, listing_id: '' });
    } else {
      onChange({ ...value, [field]: nextVal });
    }
  };

  return (
    <div
      className="form-grid"
      style={{
        gridTemplateColumns: compact
          ? 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))'
          : 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))',
      }}
    >
      <div className="field" style={{ minWidth: 0 }}>
        <label>Country</label>
        <input className="input" value="Sri Lanka" readOnly aria-label="Country Sri Lanka" />
      </div>

      <div className="field" style={{ minWidth: 0 }}>
        <label>Province {required && '*'}</label>
        <select
          className="select"
          value={value.province || ''}
          onChange={(e) => updateField('province', e.target.value)}
          required={required}
          aria-label="Province"
        >
          <option value="">All Provinces</option>
          {hasLegacyProvince && (
            <option value={value.province}>{value.province} (Legacy)</option>
          )}
          {provinces.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field" style={{ minWidth: 0 }}>
        <label>District {required && '*'}</label>
        <select
          className="select"
          value={value.district || ''}
          onChange={(e) => updateField('district', e.target.value)}
          disabled={!value.province}
          required={required}
          aria-label="District"
        >
          <option value="">{value.province ? 'All Districts' : 'Select Province first'}</option>
          {hasLegacyDistrict && (
            <option value={value.district}>{value.district} (Legacy)</option>
          )}
          {districts.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {showDsAndTown && (
        <>
          <div className="field" style={{ minWidth: 0 }}>
            <label>DS Division {required && '*'}</label>
            <select
              className="select"
              value={value.ds_division || ''}
              onChange={(e) => updateField('ds_division', e.target.value)}
              disabled={!value.district}
              required={required}
              aria-label="DS Division"
            >
              <option value="">{value.district ? 'All DS Divisions' : 'Select District first'}</option>
              {hasLegacyDs && (
                <option value={value.ds_division}>{value.ds_division} (Legacy)</option>
              )}
              {dsDivisions.map((ds) => (
                <option key={ds.name} value={ds.name}>
                  {ds.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ minWidth: 0 }}>
            <label>Town / Area {required && '*'}</label>
            <select
              className="select"
              value={value.town || ''}
              onChange={(e) => updateField('town', e.target.value)}
              disabled={!value.ds_division}
              required={required}
              aria-label="Town or Area"
            >
              <option value="">{value.ds_division ? 'All Towns / Areas' : 'Select DS Division first'}</option>
              {hasLegacyTown && (
                <option value={value.town}>{value.town} (Legacy)</option>
              )}
              {towns.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {includeSpecificPlace && (
        <div className="field" style={{ minWidth: 0 }}>
          <label>Specific Place / Business</label>
          <select
            className="select"
            value={value.listing_id || ''}
            onChange={(e) => updateField('listing_id', e.target.value)}
            aria-label="Specific Place or Business"
          >
            <option value="">All Matching Places ({matchingPlaces.length})</option>
            {matchingPlaces.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name} ({p.town})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
