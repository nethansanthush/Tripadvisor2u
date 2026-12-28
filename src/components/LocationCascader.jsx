import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

let cachedLocationsTree = null;
let locationsTreeInFlight = null;

function loadBaseLocationsTree() {
  if (cachedLocationsTree) return Promise.resolve(cachedLocationsTree);
  if (locationsTreeInFlight) return locationsTreeInFlight;
  locationsTreeInFlight = apiRequest('/api/locations')
    .then((data) => {
      cachedLocationsTree = data;
      return data;
    })
    .finally(() => {
      locationsTreeInFlight = null;
    });
  return locationsTreeInFlight;
}

export function LocationCascader({
  value,
  onChange,
  includeSpecificPlace = true,
  showDsAndTown = true,
  selectionMode = 'filter', // 'filter' (gs_division string) | 'record' (gn_division_id) | 'town' (legacy)
  compact = false,
  required = false,
}) {
  const { t, tProvince, tDistrict, tDsDivision, tGsDivision } = useLanguage();
  const [tree, setTree] = useState(cachedLocationsTree);
  const [locationError, setLocationError] = useState(false);
  const [districtExtraDs, setDistrictExtraDs] = useState([]);
  const [gsDivisions, setGsDivisions] = useState([]);
  const [gsLoading, setGsLoading] = useState(false);
  const [gsError, setGsError] = useState(false);
  const [matchingPlaces, setMatchingPlaces] = useState([]);

  useEffect(() => {
    let active = true;
    loadBaseLocationsTree()
      .then((data) => {
        if (active) {
          setTree(data);
          setLocationError(false);
        }
      })
      .catch(() => {
        if (active) setLocationError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load any extra official DS divisions for the selected District lazily
  useEffect(() => {
    if (!showDsAndTown || !value.province || !value.district) {
      setDistrictExtraDs([]);
      return;
    }
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({
      province: value.province,
      district: value.district,
    });
    apiRequest(`/api/locations/gn?${params.toString()}&q=__none__`, { signal: controller.signal })
      .then((d) => {
        if (active) setDistrictExtraDs(Array.isArray(d?.ds_divisions) ? d.ds_divisions : []);
      })
      .catch(() => {
        if (active) setDistrictExtraDs([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [showDsAndTown, value.province, value.district]);

  // Lazily fetch ONLY the GS Divisions for the selected DS Division (avoids loading 14,020 rows)
  useEffect(() => {
    if (!showDsAndTown || selectionMode === 'town' || !value.province || !value.district || !value.ds_division) {
      setGsDivisions([]);
      setGsLoading(false);
      setGsError(false);
      return;
    }
    let active = true;
    const controller = new AbortController();
    setGsLoading(true);
    setGsError(false);
    const params = new URLSearchParams({
      province: value.province,
      district: value.district,
      ds_division: value.ds_division,
    });
    apiRequest(`/api/locations/gn?${params.toString()}`, { signal: controller.signal })
      .then((d) => {
        if (active) {
          setGsDivisions(Array.isArray(d?.gn_divisions) ? d.gn_divisions : []);
          setGsError(false);
        }
      })
      .catch((err) => {
        if (active && err?.name !== 'AbortError') {
          setGsDivisions([]);
          setGsError(true);
        }
      })
      .finally(() => {
        if (active) setGsLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [showDsAndTown, selectionMode, value.province, value.district, value.ds_division]);

  useEffect(() => {
    if (!includeSpecificPlace) return;
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (value.province) params.set('province', value.province);
    if (value.district) params.set('district', value.district);
    if (value.ds_division) params.set('ds_division', value.ds_division);
    if (value.gs_division) params.set('gs_division', value.gs_division);
    if (value.town) params.set('town', value.town);

    apiRequest(`/api/listings?${params.toString()}`, { signal: controller.signal })
      .then((d) => {
        if (active) setMatchingPlaces(d.listings || []);
      })
      .catch((err) => {
        if (active && err?.name !== 'AbortError') setMatchingPlaces([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [includeSpecificPlace, value.province, value.district, value.ds_division, value.gs_division, value.town]);

  const provinces = tree?.provinces || [];
  const normProvTarget = String(value.province || '').replace(/\s+Province$/i, '').trim().toLowerCase();
  const selectedProvinceObj = provinces.find(
    (p) => p.name === value.province || (normProvTarget && p.name.toLowerCase() === normProvTarget)
  );
  const resolvedProvinceValue = selectedProvinceObj ? selectedProvinceObj.name : value.province || '';
  const districts = selectedProvinceObj?.districts || [];
  const selectedDistrictObj = districts.find(
    (d) => d.name === value.district || (value.district && d.name.toLowerCase() === String(value.district).trim().toLowerCase())
  );
  const resolvedDistrictValue = selectedDistrictObj ? selectedDistrictObj.name : value.district || '';

  const baseDsDivisions = selectedDistrictObj?.dsDivisions || [];
  const mergedDsNames = Array.from(
    new Set([
      ...baseDsDivisions.map((ds) => ds.name),
      ...districtExtraDs,
    ])
  );
  const dsLower = String(value.ds_division || '').trim().toLowerCase();
  const dsAliasTarget = (
    {
      horowpathana: 'horowpothana',
      nachchaduwa: 'nachchadoowa',
      'nuwaragam palatha central': 'anuradhapura central',
      'nuwaragam palatha east': 'anuradhapura east',
    }[dsLower] || dsLower
  );
  const matchedDsName = mergedDsNames.find((ds) => ds.toLowerCase() === dsAliasTarget) || '';
  const resolvedDsValue = matchedDsName || value.ds_division || '';
  const selectedDsObj = baseDsDivisions.find((ds) => ds.name === resolvedDsValue);
  const legacyTowns = selectedDsObj?.towns || [];

  const hasLegacyProvince = Boolean(value.province) && !selectedProvinceObj;
  const hasLegacyDistrict = Boolean(value.district) && !selectedDistrictObj;
  const hasLegacyDs = Boolean(value.ds_division) && !matchedDsName;
  const hasLegacyTown = Boolean(value.town) && !legacyTowns.includes(value.town);

  const updateField = (field, nextVal) => {
    if (field === 'province') {
      onChange({
        ...value,
        province: nextVal,
        district: '',
        ds_division: '',
        gs_division: '',
        gn_division_id: '',
        town: '',
        listing_id: '',
      });
    } else if (field === 'district') {
      onChange({
        ...value,
        district: nextVal,
        ds_division: '',
        gs_division: '',
        gn_division_id: '',
        town: '',
        listing_id: '',
      });
    } else if (field === 'ds_division') {
      onChange({
        ...value,
        ds_division: nextVal,
        gs_division: '',
        gn_division_id: '',
        town: '',
        listing_id: '',
      });
    } else if (field === 'gs_division') {
      if (selectionMode === 'record') {
        const matched = gsDivisions.find((g) => String(g.id) === String(nextVal));
        onChange({
          ...value,
          gn_division_id: nextVal ? Number(nextVal) : '',
          gs_division: matched?.name || '',
          town: matched?.name || value.town || '',
          listing_id: '',
        });
      } else {
        onChange({
          ...value,
          gs_division: nextVal,
          gn_division_id: '',
          listing_id: '',
        });
      }
    } else if (field === 'town') {
      onChange({ ...value, town: nextVal, listing_id: '' });
    } else {
      onChange({ ...value, [field]: nextVal });
    }
  };

  const finalValue = selectionMode === 'town'
    ? value.town || ''
    : selectionMode === 'record'
      ? String(value.gn_division_id || '')
      : value.gs_division || '';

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
        <label>{t('country')}</label>
        <input className="input" value={t('sriLanka')} readOnly aria-label={`${t('country')} ${t('sriLanka')}`} />
      </div>

      <div className="field" style={{ minWidth: 0 }}>
        <label>{t('province')} {required && '*'}</label>
        <select
          className="select"
          value={resolvedProvinceValue}
          onChange={(e) => updateField('province', e.target.value)}
          required={required}
          aria-label={t('province')}
          data-testid="location-province"
        >
          <option value="">{t('allProvinces')}</option>
          {hasLegacyProvince && (
            <option value={value.province}>{tProvince(value.province)} ({t('legacyTag')})</option>
          )}
          {provinces.map((p) => (
            <option key={p.name} value={p.name}>
              {tProvince(p.name)}
            </option>
          ))}
        </select>
      </div>

      <div className="field" style={{ minWidth: 0 }}>
        <label>{t('district')} {required && '*'}</label>
        <select
          className="select"
          value={resolvedDistrictValue}
          onChange={(e) => updateField('district', e.target.value)}
          disabled={!value.province}
          required={required}
          aria-label={t('district')}
          data-testid="location-district"
        >
          <option value="">{value.province ? t('allDistricts') : t('selectProvinceFirst')}</option>
          {hasLegacyDistrict && (
            <option value={value.district}>{tDistrict(value.district)} ({t('legacyTag')})</option>
          )}
          {districts.map((d) => (
            <option key={d.name} value={d.name}>
              {tDistrict(d.name)}
            </option>
          ))}
        </select>
      </div>

      {showDsAndTown && (
        <>
          <div className="field" style={{ minWidth: 0 }}>
            <label>{t('dsDivision')} {required && '*'}</label>
            <select
              className="select"
              value={resolvedDsValue}
              onChange={(e) => updateField('ds_division', e.target.value)}
              disabled={!value.district}
              required={required}
              aria-label={t('dsDivision')}
              data-testid="location-ds-division"
            >
              <option value="">
                {!value.district
                  ? t('selectDistrictFirst')
                  : mergedDsNames.length === 0 && !hasLegacyDs
                    ? t('noDsDivisionsFound')
                    : t('allDsDivisions')}
              </option>
              {hasLegacyDs && (
                <option value={value.ds_division}>{tDsDivision(value.ds_division)} ({t('legacyTag')})</option>
              )}
              {mergedDsNames.map((dsName) => (
                <option key={dsName} value={dsName}>
                  {tDsDivision(dsName)}
                </option>
              ))}
            </select>
          </div>

          {selectionMode === 'town' ? (
            <div className="field" style={{ minWidth: 0 }}>
              <label>{t('townAreaSelectLabel')} {required && '*'}</label>
              <select
                className="select"
                value={finalValue}
                onChange={(e) => updateField('town', e.target.value)}
                disabled={!value.ds_division}
                required={required}
                aria-label={t('townAreaSelectLabel')}
              >
                <option value="">{value.ds_division ? t('allTownsAreas') : t('selectDsFirst')}</option>
                {hasLegacyTown && (
                  <option value={value.town}>{value.town} ({t('legacyTag')})</option>
                )}
                {legacyTowns.map((tName) => (
                  <option key={tName} value={tName}>
                    {tName}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="field" style={{ minWidth: 0 }}>
              <label title={t('gsDivisionSub')}>
                {t('gsDivision')} {required && !value.town ? '*' : ''}
                <span style={{ display: 'block', fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                  {t('gsDivisionSub')}
                </span>
              </label>
              <select
                className="select"
                value={finalValue}
                onChange={(e) => updateField('gs_division', e.target.value)}
                disabled={!value.ds_division || gsLoading}
                required={required && selectionMode === 'record' && !value.town}
                aria-label={t('gsDivision')}
                data-testid="location-gs-division"
              >
                <option value="">
                  {!value.ds_division
                    ? t('selectDsFirst')
                    : gsLoading
                      ? t('loadingGsDivisions')
                      : gsError
                        ? t('gsLoadError')
                        : gsDivisions.length === 0
                          ? t('noGsDivisionsFound')
                          : selectionMode === 'record'
                            ? t('selectGsDivision')
                            : t('allGsDivisions')}
                </option>
                {gsDivisions.map((gn) => (
                  <option
                    key={gn.id}
                    value={selectionMode === 'record' ? String(gn.id) : gn.name}
                  >
                    {tGsDivision(gn)}{gn.gn_number ? ` (${gn.gn_number})` : ''}
                  </option>
                ))}
              </select>
              {gsError && value.ds_division && !gsLoading && (
                <small role="alert" style={{ color: 'var(--danger)', fontSize: '0.72rem', marginTop: 3 }}>
                  {t('gsLoadError')}
                </small>
              )}
              {selectionMode === 'record' && value.town && !value.gn_division_id && (
                <small style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: 3 }}>
                  {t('legacyTownPreserved')} <strong>{value.town}</strong>
                </small>
              )}
            </div>
          )}
        </>
      )}

      {includeSpecificPlace && (
        <div className="field" style={{ minWidth: 0 }}>
          <label>{t('specificPlace')}</label>
          <select
            className="select"
            value={value.listing_id || ''}
            onChange={(e) => updateField('listing_id', e.target.value)}
            aria-label={t('specificPlace')}
          >
            <option value="">{t('anyMatchingBusiness')} ({matchingPlaces.length})</option>
            {matchingPlaces.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({tGsDivision(m.gn_division) || m.town || tDistrict(m.district)})
              </option>
            ))}
          </select>
        </div>
      )}
      {locationError && (
        <div role="alert" style={{ gridColumn: '1 / -1', color: 'var(--danger)', fontSize: '0.82rem' }}>
          {t('locationLoadError')}
        </div>
      )}
    </div>
  );
}
