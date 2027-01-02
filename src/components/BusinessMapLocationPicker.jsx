import React, { useState } from 'react';
import { Check, Crosshair, ExternalLink, MapPin, Navigation, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  buildGoogleMapsPlaceUrl,
  parseGoogleMapsUrl,
  parseMapCoordinates,
} from '../../shared/mapsLocation';

export function BusinessMapLocationPicker({ value, onChange, locationHint = '' }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(() =>
    Boolean(value?.google_maps_url || (value?.latitude && value?.longitude))
  );
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');
  const [urlError, setUrlError] = useState('');
  const [coordError, setCoordError] = useState('');

  const currentUrl = value?.google_maps_url || '';
  const currentLat = value?.latitude ?? '';
  const currentLon = value?.longitude ?? '';

  const coordCheck = parseMapCoordinates(currentLat, currentLon);
  const hasValidCoords = coordCheck.valid && !coordCheck.empty;
  const latNum = hasValidCoords ? coordCheck.latitude : null;
  const lonNum = hasValidCoords ? coordCheck.longitude : null;
  const placePreviewHref = buildGoogleMapsPlaceUrl(latNum, lonNum, currentUrl);
  const hasAnyLocation = hasValidCoords || Boolean(placePreviewHref);

  const googleSearchHelperHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    locationHint ? `${locationHint}` : 'Sri Lanka'
  )}`;

  const handleUrlChange = (raw) => {
    const trimmed = String(raw || '');
    const parsed = parseGoogleMapsUrl(trimmed);
    setGeoMsg('');
    if (!parsed.valid && !parsed.empty) {
      setUrlError(parsed.error || '');
      onChange({
        ...value,
        google_maps_url: trimmed,
      });
      return;
    }
    setUrlError('');
    if (parsed.coords) {
      setCoordError('');
      onChange({
        ...value,
        google_maps_url: trimmed,
        latitude: String(parsed.coords.latitude),
        longitude: String(parsed.coords.longitude),
      });
    } else {
      onChange({
        ...value,
        google_maps_url: trimmed,
      });
    }
  };

  const handleCoordChange = (field, raw) => {
    setGeoMsg('');
    const next = {
      ...value,
      [field]: raw,
    };
    const check = parseMapCoordinates(next.latitude, next.longitude);
    setCoordError(!check.valid ? check.error : '');
    onChange(next);
  };

  const handleUseCurrentLocation = () => {
    setGeoMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMsg(t('businessMapsGeoUnsupported'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setCoordError('');
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));
        onChange({
          ...value,
          latitude: String(lat),
          longitude: String(lon),
          google_maps_url:
            value?.google_maps_url || `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`,
        });
      },
      () => {
        setLocating(false);
        setGeoMsg(t('businessMapsGeoDenied'));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleClear = () => {
    setUrlError('');
    setCoordError('');
    setGeoMsg('');
    onChange({
      latitude: '',
      longitude: '',
      google_maps_url: '',
    });
  };

  const osmBbox = hasValidCoords
    ? `${lonNum - 0.012}%2C${latNum - 0.01}%2C${lonNum + 0.012}%2C${latNum + 0.01}`
    : '';

  return (
    <div
      className="field"
      style={{
        marginTop: 4,
        padding: 12,
        borderRadius: 10,
        background: '#ffffff',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
      data-testid="business-maps-location-picker"
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <label style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.88rem' }}>
            <MapPin size={15} color="#059669" />
            {t('businessMapsLocLabel')}
          </label>
          {hasAnyLocation && !urlError && !coordError && (
            <span className="badge badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Check size={12} /> {t('businessMapsAddedBadge')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setExpanded((prev) => !prev)}
          data-testid="toggle-business-maps-picker"
        >
          <MapPin size={14} />
          <span>{expanded ? t('businessMapsHideBtn') : t('businessMapsSelectBtn')}</span>
        </button>
      </div>

      {expanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              data-testid="business-maps-geolocate-btn"
            >
              <Crosshair size={14} />
              <span>{locating ? t('businessMapsLocating') : t('businessMapsUseMyLocation')}</span>
            </button>
            <a
              href={googleSearchHelperHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <Navigation size={14} />
              <span>{t('businessMapsOpenGoogleBtn')}</span>
            </a>
            {hasAnyLocation && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleClear}
                data-testid="business-maps-clear-btn"
              >
                <X size={14} />
                <span>{t('businessMapsClearBtn')}</span>
              </button>
            )}
          </div>

          {geoMsg && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {geoMsg}
            </div>
          )}

          <div className="field">
            <label>{t('businessMapsUrlLabel')}</label>
            <input
              type="url"
              className="input"
              placeholder={t('businessMapsUrlPlaceholder')}
              value={currentUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              data-testid="business-maps-url-input"
            />
            <small style={{ color: urlError ? 'var(--danger)' : 'var(--text-muted)', fontSize: '0.75rem', marginTop: 3 }}>
              {urlError || t('businessMapsUrlExtractHint')}
            </small>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('businessMapsLatLabel')}</label>
              <input
                type="number"
                step="any"
                className="input"
                placeholder="e.g. 6.8301"
                value={currentLat}
                onChange={(e) => handleCoordChange('latitude', e.target.value)}
                data-testid="business-maps-lat-input"
              />
            </div>
            <div className="field">
              <label>{t('businessMapsLonLabel')}</label>
              <input
                type="number"
                step="any"
                className="input"
                placeholder="e.g. 80.9901"
                value={currentLon}
                onChange={(e) => handleCoordChange('longitude', e.target.value)}
                data-testid="business-maps-lon-input"
              />
            </div>
          </div>

          {coordError && (
            <div role="alert" style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
              {coordError}
            </div>
          )}

          {hasValidCoords && (
            <div
              data-testid="business-maps-preview"
              style={{
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                overflow: 'hidden',
                background: 'var(--surface-subtle)',
              }}
            >
              <iframe
                title={t('businessMapsPreviewTitle')}
                width="100%"
                height="180"
                style={{ border: 0, display: 'block' }}
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${osmBbox}&layer=mapnik&marker=${latNum}%2C${lonNum}`}
              />
              <div
                style={{
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  {t('coordinatesLabel')}: {latNum.toFixed(5)}, {lonNum.toFixed(5)}
                </span>
                {placePreviewHref && (
                  <a
                    href={placePreviewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--green-bright)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <ExternalLink size={13} />
                    <span>{t('viewOnGoogleMaps')}</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
