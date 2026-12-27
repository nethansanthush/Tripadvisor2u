export const TRANSPORT_TYPES = [
  'Bike Rentals',
  'Car Rentals',
  'Van Rentals',
  'Driver Services',
  'Airport Transfers',
  'Tourist Transport',
  'Private Vehicles',
];

export const ADVERTISEMENT_TYPES = [
  'Featured Listing',
  'Sponsored Listing',
  'Homepage Advertisement',
  'Banner Advertisement',
  'Premium Business Profile',
  'Special Deal',
  'Seasonal Promotion',
  'Location-based Promotion',
  'Category-based Promotion',
];

export const PRODUCT_CATEGORIES = [
  'Ceylon Tea & Spices',
  'Handicrafts & Batik',
  'Travel Gear & Essentials',
  'Ayurveda & Wellness',
  'Gems & Jewellery',
  'Artisan Food & Sweets',
  'Souvenirs & Gifts',
  'Local Experiences & Vouchers',
];

export const PRODUCT_AVAILABILITY = [
  'In Stock',
  'Limited Stock',
  'Made to Order',
  'Out of Stock',
];

export const CATEGORY_META = {
  hotels: {
    label: 'Hotels',
    title: 'Sri Lankan Hotels & Boutique Retreats',
    subtitle: 'Handpicked eco-lodges, heritage villas, and city sanctuaries across Sri Lanka.',
  },
  restaurants: {
    label: 'Restaurants',
    title: 'Sri Lankan Restaurants & Culinary Spots',
    subtitle: 'Authentic clay-pot rice & curry, coastal seafood, and fine dining experiences.',
  },
  'things-to-do': {
    label: 'Things to Do',
    title: 'Things to Do Across Sri Lanka',
    subtitle: 'Wildlife safaris, whale watching voyages, highland tea trails, and curated activities.',
  },
  attractions: {
    label: 'Attractions / Places',
    title: 'Iconic Sri Lankan Attractions & Heritage Places',
    subtitle: 'UNESCO rock fortresses, sacred temples, coastal ramparts, and scenic viewpoints.',
  },
  transport: {
    label: 'Transport',
    title: 'Islandwide Sri Lanka Transport & Rentals',
    subtitle: 'Cars, bikes, vans, licensed tourist drivers, airport transfers, and private vehicles.',
  },
  tours: {
    label: 'Tours',
    title: 'Curated Sri Lanka Tour Packages',
    subtitle: 'Multi-day hill country rail odysseys, cultural circuits, and custom private tours.',
  },
  deals: {
    label: 'Deals',
    title: 'Special Deals & Approved Seasonal Promotions',
    subtitle: 'Verified discounts, monsoon escapes, and limited-time offers from approved Sri Lankan partners.',
  },
};

export const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (!API_BASE_URL) return url;
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${cleanPath}`;
}

export async function apiRequest(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const res = await fetch(resolveApiUrl(url), {
    credentials: 'include',
    ...options,
    headers,
    body:
      options.body && !isFormData && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatLkr(amount, unit = '') {
  const num = Number(amount || 0);
  if (num <= 0) return unit || 'Free Entry';
  const formatted = `LKR ${num.toLocaleString('en-US')}`;
  return unit ? `${formatted} / ${unit}` : formatted;
}

export function assetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const raw = String(path);
  if (API_BASE_URL && raw.startsWith('/uploads/')) {
    return `${API_BASE_URL}${raw}`;
  }
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = raw.replace(/^\/+/, '');
  return `${cleanBase}${cleanPath}`;
}

export function buildWhatsAppUrl(phone, prefilledMessage) {
  let digits = String(phone || '+94774502211').replace(/[^0-9]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  const normalized = digits.startsWith('0')
    ? `94${digits.slice(1)}`
    : digits.length === 9 && /^[1-9]/.test(digits)
      ? `94${digits}`
      : digits;
  const text = encodeURIComponent(prefilledMessage || 'Hello, I found your listing on A to Z Tour Guide.');
  return `https://wa.me/${normalized}?text=${text}`;
}

let taxonomyCache = null;
let taxonomyInFlight = null;

export function invalidateTaxonomyCache() {
  taxonomyCache = null;
  taxonomyInFlight = null;
}

export async function getTaxonomyData(force = false) {
  if (force) invalidateTaxonomyCache();
  if (taxonomyCache) return taxonomyCache;
  if (taxonomyInFlight) return taxonomyInFlight;

  taxonomyInFlight = Promise.all([
    apiRequest('/api/categories'),
    apiRequest('/api/languages'),
  ])
    .then(([catData, langData]) => {
      taxonomyCache = {
        categories: Array.isArray(catData?.categories) ? catData.categories : [],
        sub_categories: Array.isArray(catData?.sub_categories) ? catData.sub_categories : [],
        languages: Array.isArray(langData?.languages) ? langData.languages : [],
      };
      return taxonomyCache;
    })
    .finally(() => {
      taxonomyInFlight = null;
    });

  return taxonomyInFlight;
}
