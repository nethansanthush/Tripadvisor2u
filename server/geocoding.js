import { getCanonicalLocation } from './locations.js';

export const LEGACY_COLOMBO_FALLBACK_LAT = 6.9271;
export const LEGACY_COLOMBO_FALLBACK_LON = 79.8612;

const SL_LAT_MIN = 5.7;
const SL_LAT_MAX = 10.1;
const SL_LON_MIN = 79.4;
const SL_LON_MAX = 82.1;

const POSITIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 60 * 1000;
const GEOCODE_TIMEOUT_MS = 7000;
const LIVE_NOMINATIM_MIN_INTERVAL_MS = 1100;

const CENTRAL_COLOMBO_AREAS = new Set([
  'colombo',
  'colombo fort',
  'fort',
  'pettah',
  'galle face',
  'slave island',
  'kompanna veediya',
  'maradana',
  'hultsdorf',
]);

const geocodeCache = new Map();
const inFlightLookups = new Map();
let liveNominatimQueue = Promise.resolve();
let lastLiveNominatimAt = 0;

function containsWholeToken(haystack, needle) {
  if (!haystack || !needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[\\s,])${escaped}($|[\\s,])`, 'i').test(haystack);
}

function cleanPart(value) {
  return String(value || '').trim();
}

function stripProvinceSuffix(province) {
  return cleanPart(province).replace(/\s+province$/i, '').trim();
}

function uniqueParts(parts) {
  const seen = new Set();
  const out = [];
  for (const raw of parts) {
    const val = cleanPart(raw);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

/**
 * Parses finite geographic coordinates, rejecting null, empty string, (0, 0), or out-of-range numbers.
 */
export function parseExplicitCoordinates(rawLat, rawLon) {
  if (rawLat === null || rawLat === undefined || rawLat === '') return null;
  if (rawLon === null || rawLon === undefined || rawLon === '') return null;
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (lat === 0 && lon === 0) return null;
  return { latitude: lat, longitude: lon };
}

/**
 * Detects whether stored coordinates are the legacy hardcoded Colombo default (6.9271, 79.8612)
 * on a listing whose canonical location points outside central Colombo.
 */
export function isLegacyColomboFallbackListing(listing) {
  if (!listing || typeof listing !== 'object') return false;
  const rawCountry = cleanPart(listing.country);
  if (rawCountry && !['sri lanka', 'srilanka', 'lk', 'sl'].includes(rawCountry.toLowerCase())) {
    return false;
  }
  const coords = parseExplicitCoordinates(listing.latitude, listing.longitude);
  if (!coords) return false;
  const isExactColomboFallback =
    Math.abs(coords.latitude - LEGACY_COLOMBO_FALLBACK_LAT) < 1e-4 &&
    Math.abs(coords.longitude - LEGACY_COLOMBO_FALLBACK_LON) < 1e-4;
  if (!isExactColomboFallback) return false;

  const canonical = getCanonicalLocation(listing);
  const district = cleanPart(canonical.district || listing.district).toLowerCase();
  const dsDivision = cleanPart(canonical.ds_division || listing.ds_division).toLowerCase();
  const town = cleanPart(canonical.town || listing.town).toLowerCase();
  const province = stripProvinceSuffix(canonical.province || listing.province).toLowerCase();

  if (district && district !== 'colombo') {
    return true;
  }
  if (!district && province && province !== 'western') {
    return true;
  }
  if (district === 'colombo') {
    const area = town || dsDivision;
    if (area && !CENTRAL_COLOMBO_AREAS.has(area)) {
      return true;
    }
  }
  return false;
}

function getNormalizedLocationParts(location = {}) {
  const canonical = getCanonicalLocation(location);
  const country = cleanPart(location.country) || 'Sri Lanka';
  const province = stripProvinceSuffix(canonical.province || location.province);
  const district = cleanPart(canonical.district || location.district);
  const dsDivision = cleanPart(canonical.ds_division || location.ds_division);
  const town = cleanPart(canonical.town || location.town);
  const address = cleanPart(location.address);
  return { country, province, district, dsDivision, town, address };
}

function buildLocationCacheKey(parts) {
  return JSON.stringify([
    parts.country.toLowerCase(),
    parts.province.toLowerCase(),
    parts.district.toLowerCase(),
    parts.dsDivision.toLowerCase(),
    parts.town.toLowerCase(),
    parts.address.toLowerCase(),
  ]);
}

/**
 * Builds ordered OpenStreetMap Nominatim search queries from canonical Sri Lanka location fields.
 * Returns an empty array if no actionable locality/district/address fields exist (never queries country alone).
 */
export function buildSriLankaGeocodeQueries(location = {}) {
  const { country, province, district, dsDivision, town, address } = getNormalizedLocationParts(location);
  if (!address && !town && !dsDivision && !district) {
    return [];
  }

  const candidateSets = [];
  if (address) {
    const addrParts = [address];
    if (town && !containsWholeToken(address, town)) addrParts.push(town);
    if (district && !containsWholeToken(address, district)) addrParts.push(district);
    addrParts.push(country);
    candidateSets.push(uniqueParts(addrParts));
  }
  if (town) {
    candidateSets.push(uniqueParts([town, district, country]));
    candidateSets.push(uniqueParts([town, dsDivision, district, country]));
  }
  if (dsDivision) {
    candidateSets.push(uniqueParts([dsDivision, district, country]));
  }
  if (district) {
    candidateSets.push(uniqueParts([district, province, country]));
    candidateSets.push(uniqueParts([district, country]));
  }

  const queries = [];
  const seen = new Set();
  for (const tokens of candidateSets) {
    if (tokens.length < 2) continue;
    const q = tokens.join(', ');
    const key = q.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    queries.push(q);
  }
  return queries;
}

function isWithinSriLankaBounds(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= SL_LAT_MIN &&
    lat <= SL_LAT_MAX &&
    lon >= SL_LON_MIN &&
    lon <= SL_LON_MAX
  );
}

/**
 * Synchronously resolves listing coordinates from stored non-poisoned values or the in-memory geocode cache.
 * Scrubs poisoned legacy Colombo fallback coordinates to null so invalid Colombo coords are never exposed.
 */
export function getListingCoordinatesSync(listing) {
  if (!listing || typeof listing !== 'object') {
    return { latitude: null, longitude: null };
  }
  const explicit = parseExplicitCoordinates(listing.latitude, listing.longitude);
  if (explicit && !isLegacyColomboFallbackListing(listing)) {
    return explicit;
  }

  const parts = getNormalizedLocationParts(listing);
  const cacheKey = buildLocationCacheKey(parts);
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() && cached.value) {
    return cached.value;
  }
  return { latitude: null, longitude: null };
}

/**
 * Dynamically geocodes a Sri Lankan listing location using OpenStreetMap Nominatim.
 * Never falls back to Colombo coordinates; returns null when coordinates cannot be determined.
 */
export async function geocodeSriLankaLocation(location, options = {}) {
  const parts = getNormalizedLocationParts(location);
  const queries = buildSriLankaGeocodeQueries(location);
  if (queries.length === 0 || process.env.GEOCODE_DISABLED === 'true') {
    return null;
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return null;
  }

  const useCache = !options.fetchImpl && !options.skipCache;
  const cacheKey = buildLocationCacheKey(parts);
  if (useCache) {
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
    if (inFlightLookups.has(cacheKey)) {
      return inFlightLookups.get(cacheKey);
    }
  }

  const baseUrl = (options.baseUrl || process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org/search').replace(
    /\/+$/,
    ''
  );
  const isLiveNominatim = !options.fetchImpl && baseUrl.includes('nominatim.openstreetmap.org');
  const isSriLanka = ['sri lanka', 'srilanka', 'lk', 'sl'].includes(parts.country.toLowerCase());
  const countryCodeParam = isSriLanka ? '&countrycodes=lk' : '';

  const runSerializedFetch = async (url) => {
    const doFetch = () =>
      fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AToZTourGuide/1.0 (+https://atoztourguide.com)',
        },
        signal: AbortSignal.timeout(options.timeoutMs || GEOCODE_TIMEOUT_MS),
      });
    if (!isLiveNominatim) {
      return doFetch();
    }
    const scheduled = liveNominatimQueue.then(async () => {
      const waitMs = Math.max(0, lastLiveNominatimAt + LIVE_NOMINATIM_MIN_INTERVAL_MS - Date.now());
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
      lastLiveNominatimAt = Date.now();
      return doFetch();
    });
    liveNominatimQueue = scheduled.catch(() => {});
    return scheduled;
  };

  const lookupPromise = (async () => {
    for (const q of queries) {
      try {
        const url = `${baseUrl}?format=jsonv2&limit=1${countryCodeParam}&q=${encodeURIComponent(q)}`;
        const response = await runSerializedFetch(url);
        if (!response || !response.ok) continue;
        const rows = await response.json();
        if (!Array.isArray(rows) || rows.length === 0) continue;
        const lat = Number(rows[0]?.lat);
        const lon = Number(rows[0]?.lon);
        if (isSriLanka) {
          if (!isWithinSriLankaBounds(lat, lon)) continue;
        } else if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
          continue;
        }
        const resolved = {
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lon.toFixed(6)),
        };
        if (useCache) {
          geocodeCache.set(cacheKey, { value: resolved, expiresAt: Date.now() + POSITIVE_CACHE_TTL_MS });
        }
        return resolved;
      } catch {
        // Try next canonical fallback level or fail cleanly with null
      }
    }

    if (useCache) {
      geocodeCache.set(cacheKey, { value: null, expiresAt: Date.now() + NEGATIVE_CACHE_TTL_MS });
    }
    return null;
  })();

  if (useCache) {
    inFlightLookups.set(cacheKey, lookupPromise);
  }
  try {
    return await lookupPromise;
  } finally {
    if (useCache) {
      inFlightLookups.delete(cacheKey);
    }
  }
}

/**
 * Resolves effective map coordinates for a listing: keeps valid explicit non-poisoned coordinates,
 * otherwise derives coordinates dynamically from canonical location fields or returns null.
 */
export async function resolveListingCoordinates(listing, options = {}) {
  const explicit = parseExplicitCoordinates(listing?.latitude, listing?.longitude);
  if (explicit && !isLegacyColomboFallbackListing(listing)) {
    return explicit;
  }
  return geocodeSriLankaLocation(listing, options);
}
