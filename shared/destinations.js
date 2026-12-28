// Extensible destination configuration for A to Z Tour Guide.
// Keeps Sri Lanka's existing Province -> District -> DS Division -> GS Division hierarchy
// unchanged while supporting dynamic location hierarchies for selected international hubs.

export const DEFAULT_COUNTRY_CODE = 'Sri Lanka';

export const SUPPORTED_COUNTRIES = [
  {
    code: 'Sri Lanka',
    flag: '🇱🇰',
    labelKey: 'country_SriLanka',
    defaultLabel: 'Sri Lanka',
    mode: 'sri_lanka',
    aliases: ['sri lanka', 'srilanka', 'lk', 'sl'],
  },
  {
    code: 'Maldives',
    flag: '🇲🇻',
    labelKey: 'country_Maldives',
    defaultLabel: 'Maldives',
    mode: 'international',
    aliases: ['maldives', 'mv'],
    levels: [
      { field: 'province', labelKey: 'level_Atoll', allKey: 'all_Atolls', selectPrevKey: null },
      { field: 'district', labelKey: 'level_Island', allKey: 'all_Islands', selectPrevKey: 'select_AtollFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_IslandFirst' },
    ],
    tree: {
      'Kaafu Atoll': {
        'Malé': ['Henveiru', 'Galolhu', 'Maafannu', 'Machchangolhi', 'Villingili'],
        'Hulhumalé': ['Hulhumalé Phase 1', 'Hulhumalé Phase 2', 'Beachfront Promenade'],
        'Maafushi': ['Bikini Beach Area', 'Harbour Front', 'Island Centre'],
        'Thulusdhoo': ['Cokes Surf Point', 'East Beach', 'Harbour Area'],
        'Gulhi': ['South Beach', 'Village Centre'],
      },
      'Ari Atoll (Alif Alif & Alif Dhaal)': {
        'Ukulhas': ['West Beach', 'Village Harbour'],
        'Rasdhoo': ['Bikini Beach', 'Harbour Street'],
        'Thoddoo': ['Sunrise Beach', 'Sunset Beach', 'Agricultural Quarter'],
        'Dhigurah': ['Long Beach Sandbank', 'Harbour Village'],
        'Maamigili': ['Airport Vicinity', 'Beach Road'],
      },
      'Baa Atoll': {
        'Dharavandhoo': ['Hanifaru Gateway', 'East Beach', 'Airport District'],
        'Eydhafushi': ['Harbour Promenade', 'Central Quarter'],
        'Fulhadhoo': ['West Lagoon', 'Village Core'],
      },
      'Vaavu Atoll': {
        'Fulidhoo': ['Harbour Beach', 'Sunset Cove'],
        'Thinadhoo': ['Reef Side', 'Jetty Promenade'],
      },
      'Addu Atoll': {
        'Addu City (Hithadhoo)': ['Hithadhoo Central', 'Eedhigali Kilhi'],
        'Gan': ['Gan Airport Precinct', 'Equator Causeway'],
        'Feydhoo & Maradhoo': ['Maradhoo Link Road', 'Feydhoo Waterfront'],
      },
    },
  },
  {
    code: 'Thailand',
    flag: '🇹🇭',
    labelKey: 'country_Thailand',
    defaultLabel: 'Thailand',
    mode: 'international',
    aliases: ['thailand', 'th'],
    levels: [
      { field: 'province', labelKey: 'province', allKey: 'allProvinces', selectPrevKey: null },
      { field: 'district', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'selectProvinceFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      Bangkok: {
        Bangkok: ['Sukhumvit', 'Silom & Sathorn', 'Siam', 'Riverside', 'Rattanakosin (Old Town)', 'Chatuchak'],
      },
      Phuket: {
        'Phuket Town': ['Phuket Old Town', 'Rassada Pier', 'Chalong'],
        Patong: ['Patong Beach', 'Bangla Road', 'Kalim'],
        'Kata & Karon': ['Karon Beach', 'Kata Beach', 'Kata Noi'],
        Kamala: ['Kamala Beach', 'Surin Beach', 'Bang Tao'],
      },
      Krabi: {
        'Ao Nang': ['Ao Nang Beach', 'Noppharat Thara', 'Railay Peninsula'],
        'Krabi Town': ['Pak Nam Riverside', 'Klong Jilad Pier'],
        'Koh Phi Phi': ['Tonsai Bay', 'Loh Dalum', 'Long Beach'],
      },
      'Chiang Mai': {
        'Chiang Mai City': ['Old City (Moat)', 'Nimmanhaemin', 'Night Bazaar Riverside', 'Santitham'],
      },
      'Surat Thani': {
        'Koh Samui': ['Chaweng', 'Lamai', 'Bophut Fisherman Village', 'Maenam'],
        'Koh Phangan': ['Haad Rin', 'Thong Sala', 'Srithanu'],
      },
      'Chon Buri': {
        Pattaya: ['Central Pattaya', 'Jomtien Beach', 'Naklua', 'Pratumnak Hill'],
      },
    },
  },
  {
    code: 'Vietnam',
    flag: '🇻🇳',
    labelKey: 'country_Vietnam',
    defaultLabel: 'Vietnam',
    mode: 'international',
    aliases: ['vietnam', 'viet nam', 'vn'],
    levels: [
      { field: 'province', labelKey: 'province', allKey: 'allProvinces', selectPrevKey: null },
      { field: 'district', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'selectProvinceFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      Hanoi: {
        Hanoi: ['Hoan Kiem (Old Quarter)', 'Ba Dinh', 'Tay Ho (West Lake)', 'French Quarter'],
      },
      'Ho Chi Minh City': {
        'Ho Chi Minh City': ['District 1 (Ben Thanh)', 'District 3', 'Thao Dien (District 2)', 'Bui Vien'],
      },
      'Da Nang': {
        'Da Nang': ['My Khe Beach', 'Han Riverfront', 'Son Tra Peninsula', 'Ba Na Hills Gateway'],
      },
      'Quang Nam': {
        'Hoi An': ['Ancient Town', 'An Bang Beach', 'Cam Thanh Coconut Village'],
      },
      'Quang Ninh': {
        'Ha Long': ['Bai Chay', 'Tuan Chau Marina', 'Hon Gai'],
      },
      'Lao Cai': {
        'Sa Pa': ['Sa Pa Town Centre', 'Muong Hoa Valley', 'Cat Cat Village'],
      },
      'Khanh Hoa': {
        'Nha Trang': ['Tran Phu Beachfront', 'Hon Chong', 'Cam Ranh'],
      },
      'Kien Giang': {
        'Phu Quoc': ['Duong Dong', 'Long Beach', 'An Thoi Sunset Town'],
      },
    },
  },
  {
    code: 'Singapore',
    flag: '🇸🇬',
    labelKey: 'country_Singapore',
    defaultLabel: 'Singapore',
    mode: 'international',
    aliases: ['singapore', 'sg'],
    levels: [
      { field: 'province', labelKey: 'level_Region', allKey: 'all_Regions', selectPrevKey: null },
      { field: 'district', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'select_RegionFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      'Central Region': {
        'Downtown & Bay': ['Marina Bay', 'Raffles Place', 'Clarke Quay & Boat Quay', 'Tanjong Pagar'],
        'Heritage & Shopping': ['Orchard Road', 'Bugis & Kampong Glam', 'Little India', 'Chinatown'],
        'Sentosa & HarbourFront': ['Sentosa Island', 'Resorts World Sentosa', 'HarbourFront'],
      },
      'East Region': {
        'Changi & East Coast': ['Changi Airport / Jewel', 'Changi Village', 'Katong & Joo Chiat', 'East Coast Park'],
      },
      'North Region': {
        'Mandai & Woodlands': ['Mandai Wildlife Precinct', 'Woodlands Waterfront'],
      },
      'West Region': {
        'Jurong Lake': ['Jurong East', 'Jurong Bird & Lake Precinct'],
      },
      'North-East Region': {
        'Punggol & Serangoon': ['Punggol Waterway', 'Serangoon'],
      },
    },
  },
  {
    code: 'UAE',
    flag: '🇦🇪',
    labelKey: 'country_UAE',
    defaultLabel: 'Dubai / UAE',
    mode: 'international',
    aliases: ['uae', 'dubai / uae', 'dubai/uae', 'dubai', 'united arab emirates', 'ae'],
    levels: [
      { field: 'province', labelKey: 'level_Emirate', allKey: 'all_Emirates', selectPrevKey: null },
      { field: 'district', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'select_EmirateFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      Dubai: {
        Dubai: [
          'Downtown Dubai (Burj Khalifa)',
          'Dubai Marina & JBR',
          'Palm Jumeirah',
          'Jumeirah & Kite Beach',
          'Deira & Gold Souk',
          'Al Fahidi / Bur Dubai',
          'Business Bay',
          'Hatta Mountain Enclave',
        ],
      },
      'Abu Dhabi': {
        'Abu Dhabi': ['Corniche Road', 'Yas Island', 'Saadiyat Island', 'Al Maryah Island'],
        'Al Ain': ['Al Ain Oasis', 'Jebel Hafeet'],
      },
      Sharjah: {
        Sharjah: ['Al Majaz Waterfront', 'Heart of Sharjah', 'Al Khan'],
      },
      'Ras Al Khaimah': {
        'Ras Al Khaimah': ['Al Marjan Island', 'Jebel Jais Gateway', 'Al Hamra'],
      },
      Fujairah: {
        Fujairah: ['Al Aqah Beach', 'Fujairah City Corniche'],
      },
    },
  },
  {
    code: 'Oman',
    flag: '🇴🇲',
    labelKey: 'country_Oman',
    defaultLabel: 'Oman',
    mode: 'international',
    aliases: ['oman', 'om'],
    levels: [
      { field: 'province', labelKey: 'level_Governorate', allKey: 'all_Governorates', selectPrevKey: null },
      { field: 'district', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'select_GovernorateFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      Muscat: {
        Muscat: ['Mutrah Corniche', 'Al Qurum', 'Al Mouj (The Wave)', 'Old Muscat', 'Al Bustan'],
        Seeb: ['Al Hail', 'Muscat Airport Precinct'],
      },
      Dhofar: {
        Salalah: ['Al Baleed', 'Hawana Salalah', 'Al Haffa', 'Mughsail Beach'],
      },
      'Ad Dakhiliyah': {
        Nizwa: ['Nizwa Fort & Souq', 'Jebel Akhdar', 'Al Hamra & Misfat Al Abriyeen'],
      },
      'Ash Sharqiyah South': {
        Sur: ['Sur Corniche', 'Ras Al Jinz Turtle Reserve', 'Wadi Shab Gateway'],
      },
      'Musandam': {
        Khasab: ['Khasab Harbour', 'Fjord Cruise Pier'],
      },
    },
  },
  {
    code: 'Bangladesh',
    flag: '🇧🇩',
    labelKey: 'country_Bangladesh',
    defaultLabel: 'Bangladesh',
    mode: 'international',
    aliases: ['bangladesh', 'bd'],
    levels: [
      { field: 'province', labelKey: 'level_Division', allKey: 'all_Divisions', selectPrevKey: null },
      { field: 'district', labelKey: 'district', allKey: 'allDistricts', selectPrevKey: 'select_DivisionFirst' },
      { field: 'ds_division', labelKey: 'level_City', allKey: 'all_Cities', selectPrevKey: 'selectDistrictFirst' },
      { field: 'town', labelKey: 'level_Area', allKey: 'all_Areas', selectPrevKey: 'select_CityFirst' },
    ],
    tree: {
      Dhaka: {
        Dhaka: {
          'Dhaka City': ['Gulshan & Banani', 'Dhanmondi', 'Old Dhaka (Sadarghat)', 'Uttara', 'Motijheel'],
        },
        Gazipur: {
          Gazipur: ['Bhawal National Park Area', 'Tongi'],
        },
      },
      Chattogram: {
        "Cox's Bazar": {
          "Cox's Bazar Town": ['Kolatoli Beach', 'Laboni Point', 'Inani Beach', 'Marine Drive'],
          "St. Martin's Island": ['Narikel Jinjira Jetty'],
        },
        Chattogram: {
          'Chattogram City': ['Patenga Beach', 'GEC Circle & Nasirabad', 'Agrabad'],
        },
        Bandarban: {
          'Bandarban Sadar': ['Nilgiri Road', 'Meghla & Chimbuk'],
        },
      },
      Sylhet: {
        Sylhet: {
          'Sylhet City': ['Zindabazar', 'Shahjalal Upashahar', 'Jaflong Gateway'],
        },
        Moulvibazar: {
          Sreemangal: ['Lawachara Tea Belt', 'Grand Sultan Area'],
        },
      },
      Khulna: {
        Khulna: {
          'Khulna City': ['Shib Bari', 'Sundarbans Mongla Gateway'],
        },
        Bagerhat: {
          Bagerhat: ['Shat Gombuj Mosque Precinct'],
        },
      },
      Rajshahi: {
        Rajshahi: {
          'Rajshahi City': ['Padma Riverfront', 'Shaheb Bazar'],
        },
      },
    },
  },
];

export const SUPPORTED_COUNTRY_CODES = new Set(SUPPORTED_COUNTRIES.map((c) => c.code));

const COUNTRY_BY_ALIAS = new Map();
for (const c of SUPPORTED_COUNTRIES) {
  COUNTRY_BY_ALIAS.set(c.code.toLowerCase(), c);
  COUNTRY_BY_ALIAS.set(c.defaultLabel.toLowerCase(), c);
  for (const alias of c.aliases || []) {
    COUNTRY_BY_ALIAS.set(String(alias).trim().toLowerCase(), c);
  }
}

export function getCountryConfig(countryValue) {
  const raw = String(countryValue || '').trim();
  if (!raw) return SUPPORTED_COUNTRIES[0];
  return COUNTRY_BY_ALIAS.get(raw.toLowerCase()) || null;
}

export function normalizeCountry(countryValue, fallback = '') {
  const raw = String(countryValue || '').trim();
  if (!raw) return fallback;
  const matched = COUNTRY_BY_ALIAS.get(raw.toLowerCase());
  return matched ? matched.code : raw;
}

export function isSriLankaCountry(countryValue) {
  const norm = normalizeCountry(countryValue, DEFAULT_COUNTRY_CODE);
  return norm === DEFAULT_COUNTRY_CODE;
}

export function getInternationalLevelOptions(countryCode, selections = {}) {
  const cfg = getCountryConfig(countryCode);
  if (!cfg || cfg.mode !== 'international' || !Array.isArray(cfg.levels) || !cfg.tree) {
    return { levels: [], optionsByField: {} };
  }
  const optionsByField = {};
  let cursor = cfg.tree;

  for (let i = 0; i < cfg.levels.length; i++) {
    const lvl = cfg.levels[i];
    if (!cursor || typeof cursor !== 'object') {
      optionsByField[lvl.field] = [];
      continue;
    }
    if (Array.isArray(cursor)) {
      optionsByField[lvl.field] = cursor;
      cursor = null;
    } else {
      const keys = Object.keys(cursor);
      optionsByField[lvl.field] = keys;
      const selected = String(selections[lvl.field] || '').trim();
      const matchedKey = keys.find((k) => k.toLowerCase() === selected.toLowerCase());
      cursor = matchedKey ? cursor[matchedKey] : null;
    }
  }

  return { levels: cfg.levels, optionsByField };
}
