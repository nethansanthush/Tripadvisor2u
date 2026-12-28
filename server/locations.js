import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_LOCATIONS_TREE, CANONICAL_SRI_LANKA_LOCATIONS } from './locations-data.js';
import {
  DEFAULT_COUNTRY_CODE,
  SUPPORTED_COUNTRIES,
  SUPPORTED_COUNTRY_CODES,
  getCountryConfig,
  normalizeCountry,
  isSriLankaCountry,
} from '../shared/destinations.js';

export {
  DEFAULT_COUNTRY_CODE,
  SUPPORTED_COUNTRIES,
  SUPPORTED_COUNTRY_CODES,
  getCountryConfig,
  normalizeCountry,
  isSriLankaCountry,
};

const __locationsFilename = fileURLToPath(import.meta.url);
const __locationsDirname = path.dirname(__locationsFilename);
const GN_I18N_PATH = path.join(__locationsDirname, 'gn-divisions-i18n.json');
let cachedGnI18n = null;

function getGnI18nMap() {
  if (cachedGnI18n) return cachedGnI18n;
  try {
    const raw = fs.readFileSync(GN_I18N_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    cachedGnI18n = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    cachedGnI18n = {};
  }
  return cachedGnI18n;
}

export function getGnDivisionI18n(gnCode) {
  const code = String(gnCode || '').trim();
  if (!code) return { name_si: '', name_ta: '' };
  const pair = getGnI18nMap()[code];
  if (!Array.isArray(pair)) return { name_si: '', name_ta: '' };
  return {
    name_si: typeof pair[0] === 'string' ? pair[0] : '',
    name_ta: typeof pair[1] === 'string' ? pair[1] : '',
  };
}

export function enrichGnDivisionRow(row) {
  if (!row || typeof row !== 'object') return row;
  const i18n = getGnDivisionI18n(row.gn_code);
  return {
    ...row,
    name_si: i18n.name_si || row.name_si || '',
    name_ta: i18n.name_ta || row.name_ta || '',
  };
}

// Legacy 41-DS dataset preserved for reference and backward compatibility with stored DB values.
export const LEGACY_SRI_LANKA_LOCATIONS = {
  country: 'Sri Lanka',
  provinces: [
    {
      name: 'Western Province',
      districts: [
        {
          name: 'Colombo',
          dsDivisions: [
            {
              name: 'Sri Jayawardenepura Kotte',
              towns: ['Nugegoda', 'Nawala', 'Rajagiriya', 'Ethul Kotte', 'Pita Kotte', 'Battaramulla'],
            },
            {
              name: 'Colombo',
              towns: ['Fort', 'Galle Face', 'Kollupitiya', 'Bambalapitiya', 'Cinnamon Gardens', 'Slave Island'],
            },
            {
              name: 'Dehiwala',
              towns: ['Dehiwala', 'Mount Lavinia', 'Attidiya', 'Kalubowila'],
            },
            {
              name: 'Maharagama',
              towns: ['Maharagama', 'Pannipitiya', 'Kottawa'],
            },
          ],
        },
        {
          name: 'Gampaha',
          dsDivisions: [
            {
              name: 'Negombo',
              towns: ['Negombo Beach', 'Ettukala', 'Kochchikade', 'Negombo Town'],
            },
            {
              name: 'Katana',
              towns: ['Katunayake', 'Seeduwa', 'Raddolugama'],
            },
          ],
        },
        {
          name: 'Kalutara',
          dsDivisions: [
            {
              name: 'Bentota-Beruwala',
              towns: ['Beruwala', 'Aluthgama', 'Moragalla'],
            },
            {
              name: 'Kalutara',
              towns: ['Kalutara North', 'Wadduwa', 'Payagala'],
            },
          ],
        },
      ],
    },
    {
      name: 'Central Province',
      districts: [
        {
          name: 'Kandy',
          dsDivisions: [
            {
              name: 'Kandy Four Gravets',
              towns: ['Kandy City', 'Peradeniya', 'Asgiriya', 'Anniewatta'],
            },
            {
              name: 'Kundasale',
              towns: ['Digana', 'Kundasale', 'Menikhinna'],
            },
          ],
        },
        {
          name: 'Matale',
          dsDivisions: [
            {
              name: 'Dambulla',
              towns: ['Sigiriya', 'Dambulla', 'Habarana', 'Kandalama'],
            },
            {
              name: 'Matale',
              towns: ['Matale Town', 'Aluvihare', 'Riverston'],
            },
          ],
        },
        {
          name: 'Nuwara Eliya',
          dsDivisions: [
            {
              name: 'Nuwara Eliya',
              towns: ['Nuwara Eliya Town', 'Gregory Lake', 'Nanu Oya', 'Ramboda'],
            },
            {
              name: 'Ambagamuwa',
              towns: ['Hatton', 'Nallathanniya', 'Maskeliya'],
            },
          ],
        },
      ],
    },
    {
      name: 'Southern Province',
      districts: [
        {
          name: 'Galle',
          dsDivisions: [
            {
              name: 'Galle Four Gravets',
              towns: ['Galle Fort', 'Unawatuna', 'Thalpe', 'Rumassala'],
            },
            {
              name: 'Hikkaduwa',
              towns: ['Hikkaduwa', 'Narigama', 'Dodanduwa'],
            },
            {
              name: 'Bentota',
              towns: ['Bentota Beach', 'Kosgoda', 'Induruwa'],
            },
          ],
        },
        {
          name: 'Matara',
          dsDivisions: [
            {
              name: 'Weligama',
              towns: ['Weligama', 'Mirissa', 'Midigama'],
            },
            {
              name: 'Matara',
              towns: ['Polhena', 'Matara Fort', 'Dondra'],
            },
          ],
        },
        {
          name: 'Hambantota',
          dsDivisions: [
            {
              name: 'Tissamaharama',
              towns: ['Tissamaharama', 'Yala', 'Kirinda'],
            },
            {
              name: 'Tangalle',
              towns: ['Tangalle', 'Rekawa', 'Goyambokka'],
            },
          ],
        },
      ],
    },
    {
      name: 'Uva Province',
      districts: [
        {
          name: 'Badulla',
          dsDivisions: [
            {
              name: 'Ella',
              towns: ['Ella Town', 'Demodara', 'Nine Arch Bridge Area', 'Kithalella'],
            },
            {
              name: 'Haputale',
              towns: ['Haputale', 'Idalgashinna', 'Diyaluma'],
            },
          ],
        },
        {
          name: 'Monaragala',
          dsDivisions: [
            {
              name: 'Wellawaya',
              towns: ['Wellawaya', 'Buduruwagala', 'Ella-Wellawaya Road'],
            },
          ],
        },
      ],
    },
    {
      name: 'North Central Province',
      districts: [
        {
          name: 'Anuradhapura',
          dsDivisions: [
            {
              name: 'Nuwaragam Palatha East',
              towns: ['Anuradhapura Sacred City', 'Mihintale', 'New Town'],
            },
          ],
        },
        {
          name: 'Polonnaruwa',
          dsDivisions: [
            {
              name: 'Thamankaduwa',
              towns: ['Polonnaruwa Ancient City', 'Kaduruwela', 'Giritale'],
            },
          ],
        },
      ],
    },
    {
      name: 'Eastern Province',
      districts: [
        {
          name: 'Trincomalee',
          dsDivisions: [
            {
              name: 'Trincomalee Town & Gravets',
              towns: ['Uppuveli', 'Nilaveli', 'Fort Frederick'],
            },
          ],
        },
        {
          name: 'Ampara',
          dsDivisions: [
            {
              name: 'Pottuvil',
              towns: ['Arugam Bay', 'Pottuvil', 'Panama'],
            },
            {
              name: 'Ampara',
              towns: ['Ampara Town', 'Uhana', 'Gal Oya'],
            },
          ],
        },
        {
          name: 'Batticaloa',
          dsDivisions: [
            {
              name: 'Manmunai North',
              towns: ['Batticaloa Town', 'Kallady', 'Pasikudah Road'],
            },
            {
              name: 'Koralai Pattu',
              towns: ['Pasikudah', 'Kalkudah', 'Valachchenai'],
            },
          ],
        },
      ],
    },
    {
      name: 'Northern Province',
      districts: [
        {
          name: 'Jaffna',
          dsDivisions: [
            {
              name: 'Jaffna',
              towns: ['Jaffna Town', 'Nallur', 'Jaffna Fort'],
            },
            {
              name: 'Delft',
              towns: ['Delft Island', 'Kayts'],
            },
          ],
        },
        {
          name: 'Kilinochchi',
          dsDivisions: [
            {
              name: 'Karachchi',
              towns: ['Kilinochchi Town', 'Iranamadu', 'Paranthan'],
            },
          ],
        },
        {
          name: 'Mannar',
          dsDivisions: [
            {
              name: 'Mannar Town',
              towns: ['Mannar Town', 'Talaimannar', 'Pesalai'],
            },
          ],
        },
        {
          name: 'Mullaitivu',
          dsDivisions: [
            {
              name: 'Maritimepattu',
              towns: ['Mullaitivu Town', 'Nayaru', 'Kokkilai'],
            },
          ],
        },
        {
          name: 'Vavuniya',
          dsDivisions: [
            {
              name: 'Vavuniya',
              towns: ['Vavuniya Town', 'Omanthai', 'Madukanda'],
            },
          ],
        },
      ],
    },
    {
      name: 'North Western Province',
      districts: [
        {
          name: 'Puttalam',
          dsDivisions: [
            {
              name: 'Kalpitiya',
              towns: ['Kalpitiya', 'Kudawa', 'Alankuda'],
            },
          ],
        },
        {
          name: 'Kurunegala',
          dsDivisions: [
            {
              name: 'Kurunegala',
              towns: ['Kurunegala Town', 'Yapahuwa'],
            },
          ],
        },
      ],
    },
    {
      name: 'Sabaragamuwa Province',
      districts: [
        {
          name: 'Ratnapura',
          dsDivisions: [
            {
              name: 'Ratnapura',
              towns: ['Ratnapura City', 'Sinharaja North'],
            },
          ],
        },
        {
          name: 'Kegalle',
          dsDivisions: [
            {
              name: 'Rambukkana',
              towns: ['Pinnawala', 'Kegalle Town'],
            },
          ],
        },
      ],
    },
  ],
};

// Authoritative canonical hierarchy served to public/app location cascaders.
export const SRI_LANKA_LOCATIONS = CANONICAL_SRI_LANKA_LOCATIONS;
export { CANONICAL_LOCATIONS_TREE, CANONICAL_SRI_LANKA_LOCATIONS };

export const LOCATION_ALIASES = {
  provinces: {
    'western province': 'Western',
    western: 'Western',
    'central province': 'Central',
    central: 'Central',
    'southern province': 'Southern',
    southern: 'Southern',
    'northern province': 'Northern',
    northern: 'Northern',
    'eastern province': 'Eastern',
    eastern: 'Eastern',
    'north western province': 'North Western',
    'north western': 'North Western',
    'north central province': 'North Central',
    'north central': 'North Central',
    'uva province': 'Uva',
    uva: 'Uva',
    'sabaragamuwa province': 'Sabaragamuwa',
    sabaragamuwa: 'Sabaragamuwa',
  },
  // District-scoped unambiguous DS Division aliases (`District|lowercaseLegacyDs` -> canonical DS Division)
  dsDivisions: {
    'Kandy|kandy four gravets': 'Kandy',
    'Galle|galle four gravets': 'Galle',
    'Galle|bentota': 'Benthota',
    'Ampara|pottuvil': 'Pothuvil',
    'Batticaloa|manmunai north': 'Batticaloa',
    'Mannar|mannar town': 'Mannar',
    'Trincomalee|trincomalee town & gravets': 'Trincomalee',
  },
  // District-scoped unambiguous Town/Area aliases (`District|lowercaseLegacyTown` -> canonical Town/Area)
  towns: {
    'Galle|galle fort': 'Fort',
    'Kandy|kandy city': 'Kandy',
    'Badulla|ella town': 'Ella',
    'Matale|matale town': 'Matale',
    'Nuwara Eliya|nuwara eliya town': 'Nuwara Eliya',
    'Polonnaruwa|polonnaruwa ancient city': 'Polonnaruwa',
    'Ampara|ampara town': 'Ampara',
    'Ampara|pottuvil': 'Pothuvil',
    'Batticaloa|batticaloa town': 'Batticaloa',
    'Batticaloa|valachchenai': 'Valaichchenai',
    'Jaffna|jaffna town': 'Jaffna',
    'Kilinochchi|kilinochchi town': 'Kilinochchi',
    'Mannar|mannar town': 'Mannar',
    'Mullaitivu|mullaitivu town': 'Mullaitivu',
    'Vavuniya|vavuniya town': 'Vavuniya',
    'Kurunegala|kurunegala town': 'Kurunegala',
    'Ratnapura|ratnapura city': 'Ratnapura',
  },
};

// Build fast canonical lookup indexes once at startup (strictly unambiguous lookups).
const CANONICAL_PROVINCE_BY_LOWER = new Map();
const CANONICAL_DISTRICT_BY_LOWER = new Map();
const CANONICAL_DS_BY_DISTRICT_AND_LOWER = new Map();
const CANONICAL_TOWN_BY_DS_AND_LOWER = new Map();
const CANONICAL_TOWN_UNIQUE_DS_BY_DISTRICT = new Map();

for (const [provName, districtsObj] of Object.entries(CANONICAL_LOCATIONS_TREE)) {
  CANONICAL_PROVINCE_BY_LOWER.set(provName.toLowerCase(), provName);
  for (const [distName, dsObj] of Object.entries(districtsObj)) {
    CANONICAL_DISTRICT_BY_LOWER.set(distName.toLowerCase(), distName);
    const townToDsSet = new Map();
    for (const [dsName, towns] of Object.entries(dsObj)) {
      CANONICAL_DS_BY_DISTRICT_AND_LOWER.set(`${distName}|${dsName.toLowerCase()}`, dsName);
      for (const townName of towns) {
        CANONICAL_TOWN_BY_DS_AND_LOWER.set(`${distName}|${dsName}|${townName.toLowerCase()}`, townName);
        const tLower = townName.toLowerCase();
        if (!townToDsSet.has(tLower)) townToDsSet.set(tLower, []);
        townToDsSet.get(tLower).push({ dsName, townName });
      }
    }
    for (const [tLower, entries] of townToDsSet.entries()) {
      if (entries.length === 1) {
        CANONICAL_TOWN_UNIQUE_DS_BY_DISTRICT.set(`${distName}|${tLower}`, entries[0]);
      }
    }
  }
}

export function normalizeProvince(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (LOCATION_ALIASES.provinces[lower]) {
    return LOCATION_ALIASES.provinces[lower];
  }
  const stripped = lower.replace(/\s+province$/i, '').trim();
  if (CANONICAL_PROVINCE_BY_LOWER.has(stripped)) {
    return CANONICAL_PROVINCE_BY_LOWER.get(stripped);
  }
  return raw;
}

export function normalizeDistrict(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return CANONICAL_DISTRICT_BY_LOWER.get(raw.toLowerCase()) || raw;
}

export function normalizeDsDivision(value, district = '') {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const canonDist = normalizeDistrict(district);
  const lower = raw.toLowerCase();
  if (canonDist) {
    const direct = CANONICAL_DS_BY_DISTRICT_AND_LOWER.get(`${canonDist}|${lower}`);
    if (direct) return direct;
    const aliased = LOCATION_ALIASES.dsDivisions[`${canonDist}|${lower}`];
    if (aliased) return aliased;
  }
  return raw;
}

export function normalizeTown(value, dsDivision = '', district = '') {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const canonDist = normalizeDistrict(district);
  const canonDs = normalizeDsDivision(dsDivision, canonDist);
  const lower = raw.toLowerCase();
  if (canonDist && canonDs) {
    const direct = CANONICAL_TOWN_BY_DS_AND_LOWER.get(`${canonDist}|${canonDs}|${lower}`);
    if (direct) return direct;
  }
  if (canonDist) {
    const aliased = LOCATION_ALIASES.towns[`${canonDist}|${lower}`];
    if (aliased) return aliased;
    const uniqueRelocated = CANONICAL_TOWN_UNIQUE_DS_BY_DISTRICT.get(`${canonDist}|${lower}`);
    if (uniqueRelocated) return uniqueRelocated.townName;
  }
  return raw;
}

export function getCanonicalLocation(loc = {}) {
  const provinceRaw = String(loc.province || '').trim();
  const districtRaw = String(loc.district || '').trim();
  const dsRaw = String(loc.ds_division || '').trim();
  const townRaw = String(loc.town || '').trim();

  const canonicalProvince = normalizeProvince(provinceRaw);
  const canonicalDistrict = normalizeDistrict(districtRaw);
  let canonicalDsDivision = normalizeDsDivision(dsRaw, canonicalDistrict);
  const canonicalTown = normalizeTown(townRaw, canonicalDsDivision, canonicalDistrict);

  // If stored DS Division does not contain this town in canonical tree,
  // check whether the town unambiguously maps to exactly one canonical DS Division in that district.
  if (canonicalDistrict && canonicalTown) {
    const existsUnderNormalizedDs = canonicalDsDivision
      ? CANONICAL_TOWN_BY_DS_AND_LOWER.has(
          `${canonicalDistrict}|${canonicalDsDivision}|${canonicalTown.toLowerCase()}`
        )
      : false;
    if (!existsUnderNormalizedDs) {
      const uniqueRelocated = CANONICAL_TOWN_UNIQUE_DS_BY_DISTRICT.get(
        `${canonicalDistrict}|${canonicalTown.toLowerCase()}`
      );
      if (uniqueRelocated) {
        canonicalDsDivision = uniqueRelocated.dsName;
      }
    }
  }

  return {
    province: canonicalProvince,
    district: canonicalDistrict,
    ds_division: canonicalDsDivision,
    town: canonicalTown,
    raw: {
      province: provinceRaw,
      district: districtRaw,
      ds_division: dsRaw,
      town: townRaw,
    },
  };
}

export function matchesLocation(item = {}, filter = {}) {
  const itemCountry = normalizeCountry(item.country, DEFAULT_COUNTRY_CODE);
  const filterCountry = filter.country ? normalizeCountry(filter.country) : '';

  if (filterCountry && filterCountry.toLowerCase() !== 'all') {
    if (itemCountry.toLowerCase() !== filterCountry.toLowerCase()) {
      return false;
    }
  }

  const isItemSriLanka = itemCountry === DEFAULT_COUNTRY_CODE;
  if (!isItemSriLanka) {
    if (filter.province) {
      if (String(item.province || '').trim().toLowerCase() !== String(filter.province).trim().toLowerCase()) {
        return false;
      }
    }
    if (filter.district) {
      if (String(item.district || '').trim().toLowerCase() !== String(filter.district).trim().toLowerCase()) {
        return false;
      }
    }
    if (filter.ds_division) {
      if (String(item.ds_division || '').trim().toLowerCase() !== String(filter.ds_division).trim().toLowerCase()) {
        return false;
      }
    }
    if (filter.town) {
      if (String(item.town || '').trim().toLowerCase() !== String(filter.town).trim().toLowerCase()) {
        return false;
      }
    }
    return true;
  }

  const itemCanon = getCanonicalLocation(item);

  if (filter.province) {
    const fProv = String(filter.province).trim();
    const fCanonProv = normalizeProvince(fProv);
    const itemProvRaw = String(item.province || '').trim();
    if (
      itemProvRaw.toLowerCase() !== fProv.toLowerCase() &&
      itemCanon.province.toLowerCase() !== fCanonProv.toLowerCase()
    ) {
      return false;
    }
  }

  if (filter.district) {
    const fDist = String(filter.district).trim();
    const fCanonDist = normalizeDistrict(fDist);
    const itemDistRaw = String(item.district || '').trim();
    if (
      itemDistRaw.toLowerCase() !== fDist.toLowerCase() &&
      itemCanon.district.toLowerCase() !== fCanonDist.toLowerCase()
    ) {
      return false;
    }
  }

  if (filter.ds_division) {
    const fDs = String(filter.ds_division).trim();
    const fCanonDs = normalizeDsDivision(fDs, filter.district || itemCanon.district);
    const itemDsRaw = String(item.ds_division || '').trim();
    const itemDsNormOnly = normalizeDsDivision(itemDsRaw, itemCanon.district);
    const matchesRaw = itemDsRaw.toLowerCase() === fDs.toLowerCase();
    const matchesDirectNorm = itemDsNormOnly.toLowerCase() === fCanonDs.toLowerCase();
    const matchesRelocated = itemCanon.ds_division.toLowerCase() === fCanonDs.toLowerCase();
    if (!matchesRaw && !matchesDirectNorm && !matchesRelocated) {
      return false;
    }
  }

  if (filter.town) {
    const fTown = String(filter.town).trim();
    const fCanonTown = normalizeTown(
      fTown,
      filter.ds_division || itemCanon.ds_division,
      filter.district || itemCanon.district
    );
    const itemTownRaw = String(item.town || '').trim();
    if (
      itemTownRaw.toLowerCase() !== fTown.toLowerCase() &&
      itemCanon.town.toLowerCase() !== fCanonTown.toLowerCase()
    ) {
      return false;
    }
  }

  return true;
}

export function getProvinceVariants(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  const canon = normalizeProvince(raw);
  const variants = new Set([raw]);
  if (canon) {
    variants.add(canon);
    variants.add(`${canon} Province`);
  }
  return Array.from(variants);
}

export function getDistrictVariants(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  const canon = normalizeDistrict(raw);
  return Array.from(new Set([raw, canon].filter(Boolean)));
}

export function buildLocationsWithGnHierarchy(baseLocations, gnRows = []) {
  const byDsKey = new Map();
  const extraDsByProvDist = new Map();
  for (const row of gnRows) {
    const key = `${row.province}|${row.district}|${row.ds_division}`;
    if (!byDsKey.has(key)) byDsKey.set(key, []);
    byDsKey.get(key).push(
      enrichGnDivisionRow({
        id: row.id,
        gn_code: row.gn_code,
        gn_number: row.gn_number || '',
        name: row.name,
      })
    );
    const pdKey = `${row.province}|${row.district}`;
    if (!extraDsByProvDist.has(pdKey)) extraDsByProvDist.set(pdKey, new Set());
    extraDsByProvDist.get(pdKey).add(row.ds_division);
  }

  let includedCount = 0;
  const provinces = (baseLocations?.provinces || []).map((prov) => ({
    ...prov,
    districts: (prov.districts || []).map((dist) => {
      const existingNames = new Set((dist.dsDivisions || []).map((d) => d.name));
      const mergedDs = (dist.dsDivisions || []).map((ds) => {
        const key = `${prov.name}|${dist.name}|${ds.name}`;
        const gsDivisions = byDsKey.get(key) || [];
        includedCount += gsDivisions.length;
        return {
          ...ds,
          gsDivisions,
        };
      });
      const allDsForDist = extraDsByProvDist.get(`${prov.name}|${dist.name}`) || new Set();
      for (const dsName of allDsForDist) {
        if (existingNames.has(dsName)) continue;
        const gsDivisions = byDsKey.get(`${prov.name}|${dist.name}|${dsName}`) || [];
        includedCount += gsDivisions.length;
        mergedDs.push({
          name: dsName,
          towns: [],
          gsDivisions,
        });
      }
      return {
        ...dist,
        dsDivisions: mergedDs,
      };
    }),
  }));

  return {
    ...baseLocations,
    provinces,
    gn_summary: {
      total: includedCount,
    },
  };
}
