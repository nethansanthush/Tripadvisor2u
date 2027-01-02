const GOOGLE_HOST_REGEX = /^([a-z0-9-]+\.)*google\.[a-z.]{2,}$/i;

export function parseMapCoordinates(rawLat, rawLon) {
  const latEmpty = rawLat === null || rawLat === undefined || String(rawLat).trim() === '';
  const lonEmpty = rawLon === null || rawLon === undefined || String(rawLon).trim() === '';
  if (latEmpty && lonEmpty) {
    return { empty: true, valid: true, latitude: null, longitude: null };
  }
  if (latEmpty || lonEmpty) {
    return {
      empty: false,
      valid: false,
      latitude: null,
      longitude: null,
      error: 'Both Latitude and Longitude must be provided together.',
    };
  }
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return {
      empty: false,
      valid: false,
      latitude: null,
      longitude: null,
      error: 'Latitude and Longitude must be valid numbers.',
    };
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || (lat === 0 && lon === 0)) {
    return {
      empty: false,
      valid: false,
      latitude: null,
      longitude: null,
      error: 'Coordinates must be valid Latitude (-90 to 90) and Longitude (-180 to 180).',
    };
  }
  return { empty: false, valid: true, latitude: lat, longitude: lon };
}

export function isAllowedGoogleMapsHost(hostname = '', pathname = '') {
  const host = String(hostname || '').trim().toLowerCase();
  const path = String(pathname || '').trim().toLowerCase();
  if (!host) return false;
  if (host === 'maps.app.goo.gl') return true;
  if (host === 'goo.gl') return path.startsWith('/maps');
  if (GOOGLE_HOST_REGEX.test(host)) {
    return host.startsWith('maps.') || path.startsWith('/maps');
  }
  return false;
}

export function sanitizeGoogleMapsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 1200) return '';
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (/^(maps\.app\.goo\.gl|goo\.gl|maps\.google\.|(?:www\.)?google\.)/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
  if (!isAllowedGoogleMapsHost(parsed.hostname, parsed.pathname)) return '';
  parsed.protocol = 'https:';
  return parsed.toString();
}

function tryExtractPairFromQueryValue(raw) {
  if (!raw) return null;
  const decoded = decodeURIComponent(String(raw)).trim();
  const match = decoded.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (!match) return null;
  const check = parseMapCoordinates(match[1], match[2]);
  return check.valid && !check.empty ? { latitude: check.latitude, longitude: check.longitude } : null;
}

export function extractCoordinatesFromGoogleMapsUrl(safeUrl) {
  if (!safeUrl) return null;
  let parsed;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return null;
  }

  // 1. Exact place pin !3dLAT!4dLON
  const pinMatch = safeUrl.match(/!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (pinMatch) {
    const check = parseMapCoordinates(pinMatch[1], pinMatch[2]);
    if (check.valid && !check.empty) {
      return { latitude: check.latitude, longitude: check.longitude };
    }
  }

  // 2. Map viewport / pin @LAT,LON
  const atMatch = safeUrl.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/);
  if (atMatch) {
    const check = parseMapCoordinates(atMatch[1], atMatch[2]);
    if (check.valid && !check.empty) {
      return { latitude: check.latitude, longitude: check.longitude };
    }
  }

  // 3. Query params q, query, ll, center, destination
  for (const key of ['q', 'query', 'll', 'center', 'destination']) {
    const pair = tryExtractPairFromQueryValue(parsed.searchParams.get(key));
    if (pair) return pair;
  }

  // 4. Path /search/LAT,LON or /dir/.../LAT,LON
  const pathMatch = parsed.pathname.match(/\/(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)(?:\/|$)/);
  if (pathMatch) {
    const check = parseMapCoordinates(pathMatch[1], pathMatch[2]);
    if (check.valid && !check.empty) {
      return { latitude: check.latitude, longitude: check.longitude };
    }
  }

  return null;
}

export function parseGoogleMapsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { empty: true, valid: true, url: '', coords: null };
  }
  const safeUrl = sanitizeGoogleMapsUrl(trimmed);
  if (!safeUrl) {
    return {
      empty: false,
      valid: false,
      url: '',
      coords: null,
      error: 'Please enter a valid Google Maps link (e.g. https://maps.app.goo.gl/... or https://www.google.com/maps/...).',
    };
  }
  const coords = extractCoordinatesFromGoogleMapsUrl(safeUrl);
  return {
    empty: false,
    valid: true,
    url: safeUrl,
    coords,
  };
}

export function buildGoogleMapsPlaceUrl(latitude, longitude, preferredUrl = '') {
  const safePreferred = sanitizeGoogleMapsUrl(preferredUrl);
  if (safePreferred) return safePreferred;
  const check = parseMapCoordinates(latitude, longitude);
  if (check.valid && !check.empty) {
    return `https://www.google.com/maps/search/?api=1&query=${check.latitude},${check.longitude}`;
  }
  return '';
}

export function buildGoogleMapsDirectionsUrl(latitude, longitude) {
  const check = parseMapCoordinates(latitude, longitude);
  if (check.valid && !check.empty) {
    return `https://www.google.com/maps/dir/?api=1&destination=${check.latitude},${check.longitude}`;
  }
  return '';
}
