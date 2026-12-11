import fs from 'node:fs';
import path from 'node:path';

const ART_SPECS = [
  { file: 'hotel-colombo.svg', title: 'Cinnamon Crest Sanctuary', sub: 'Western Province • Colombo', c1: '#062c1c', c2: '#0f5132', accent: '#34d399', motif: 'palm' },
  { file: 'hotel-kotte.svg', title: 'Diyawanna Lakefront Pavilion', sub: 'Nugegoda • Sri Jayawardenepura Kotte', c1: '#041f15', c2: '#134e35', accent: '#6ee7b7', motif: 'arch' },
  { file: 'hotel-ella.svg', title: 'Nine Arch Cloud Retreat', sub: 'Uva Province • Ella', c1: '#052217', c2: '#1b4332', accent: '#a7f3d0', motif: 'hills' },
  { file: 'hotel-galle.svg', title: 'Bastion Courtyard Villa', sub: 'Southern Province • Galle Fort', c1: '#071e16', c2: '#14532d', accent: '#4ade80', motif: 'fort' },
  { file: 'restaurant-kotte.svg', title: 'Kotte Spice Verandah', sub: 'Nugegoda • Fine Sri Lankan Dining', c1: '#0b2518', c2: '#164e32', accent: '#facc15', motif: 'spice' },
  { file: 'restaurant-galle.svg', title: 'Southern Coast Curry House', sub: 'Unawatuna • Oceanfront Dining', c1: '#052019', c2: '#0d4a3a', accent: '#34d399', motif: 'wave' },
  { file: 'restaurant-kandy.svg', title: 'Mahaweli Heritage Kitchen', sub: 'Kandy City • Kandyan Royal Cuisine', c1: '#092416', c2: '#1a4d2e', accent: '#fbbf24', motif: 'arch' },
  { file: 'attraction-sigiriya.svg', title: 'Sigiriya Lion Rock Fortress', sub: 'Matale • UNESCO World Heritage', c1: '#071d12', c2: '#144d2a', accent: '#f59e0b', motif: 'rock' },
  { file: 'attraction-galle.svg', title: 'Galle Dutch Fort Ramparts', sub: 'Galle • Historic Coastal Citadel', c1: '#041b17', c2: '#0f4c3f', accent: '#34d399', motif: 'fort' },
  { file: 'attraction-temple.svg', title: 'Sacred Temple of the Tooth', sub: 'Kandy • Cultural Heart of Lanka', c1: '#081f15', c2: '#134e32', accent: '#fde047', motif: 'arch' },
  { file: 'activity-yala.svg', title: 'Yala Leopard Dawn Safari', sub: 'Hambantota • Wilderness Expedition', c1: '#081b10', c2: '#1c4524', accent: '#86efac', motif: 'hills' },
  { file: 'activity-mirissa.svg', title: 'Mirissa Blue Whale Voyage', sub: 'Matara • Southern Ocean Safari', c1: '#031d1f', c2: '#0c4a4e', accent: '#2dd4bf', motif: 'wave' },
  { file: 'activity-tea.svg', title: 'Nuwara Eliya Tea Trail', sub: 'Central Highlands • Estate Tasting', c1: '#052414', c2: '#166534', accent: '#4ade80', motif: 'hills' },
  { file: 'transport-car.svg', title: 'Ceylon Executive Sedan Fleet', sub: 'Colombo & Nugegoda • Chauffeur & Self-Drive', c1: '#061a12', c2: '#0f3d28', accent: '#22c55e', motif: 'road' },
  { file: 'transport-van.svg', title: 'Lanka Group KDH Luxury Van', sub: 'Islandwide Group Transfers', c1: '#051f17', c2: '#14532d', accent: '#34d399', motif: 'road' },
  { file: 'transport-bike.svg', title: 'Southern Coast Scooter & Bike', sub: 'Galle & Unawatuna • Daily Rentals', c1: '#071e14', c2: '#114b30', accent: '#6ee7b7', motif: 'palm' },
  { file: 'transport-airport.svg', title: 'Katunayake Express Transfer', sub: 'BIA Airport • 24/7 Meet & Greet', c1: '#041811', c2: '#0e4429', accent: '#4ade80', motif: 'road' },
  { file: 'transport-driver.svg', title: 'SLTDA Certified Tourist Chauffeur', sub: 'Multilingual Islandwide Guides', c1: '#071f14', c2: '#165b38', accent: '#a7f3d0', motif: 'hills' },
  { file: 'transport-tourist.svg', title: 'Highland Panoramic Mini-Coach', sub: 'Kandy • Ella • Cultural Triangle', c1: '#061d14', c2: '#12492d', accent: '#34d399', motif: 'road' },
  { file: 'transport-private.svg', title: 'VIP Hybrid Private SUV', sub: 'Colombo • Business & Leisure', c1: '#051912', c2: '#0e3a26', accent: '#22c55e', motif: 'road' },
  { file: 'tour-hillcountry.svg', title: '7-Day Emerald Highlands Odyssey', sub: 'Kandy • Nuwara Eliya • Ella', c1: '#052115', c2: '#155e37', accent: '#4ade80', motif: 'hills' },
  { file: 'tour-cultural.svg', title: 'Ancient Kingdoms Heritage Circuit', sub: 'Anuradhapura • Sigiriya • Polonnaruwa', c1: '#091f13', c2: '#1a4d2c', accent: '#fbbf24', motif: 'rock' },
  { file: 'ad-banner.svg', title: 'Emerald Monsoon Escape', sub: 'Exclusive Sri Lankan Seasonal Rates', c1: '#03140d', c2: '#0f4c2e', accent: '#34d399', motif: 'palm' },
];

function motifPath(motif, accent) {
  switch (motif) {
    case 'rock':
      return `<path d="M160 410 L260 220 L330 205 L480 205 L560 240 L650 410 Z" fill="#091a10" stroke="${accent}" stroke-width="2" opacity="0.9"/>
              <circle cx="670" cy="140" r="46" fill="${accent}" opacity="0.28"/>`;
    case 'hills':
      return `<path d="M0 370 Q180 240 360 320 T800 280 L800 450 L0 450 Z" fill="#092417" opacity="0.9"/>
              <path d="M0 400 Q240 290 480 360 T800 330 L800 450 L0 450 Z" fill="#06170e"/>
              <circle cx="660" cy="120" r="42" fill="${accent}" opacity="0.25"/>`;
    case 'wave':
      return `<path d="M0 330 Q140 290 280 330 T560 330 T800 320 L800 450 L0 450 Z" fill="#073129" opacity="0.9"/>
              <path d="M0 370 Q160 335 320 370 T640 370 T800 365 L800 450 L0 450 Z" fill="#041c17"/>
              <circle cx="640" cy="125" r="44" fill="${accent}" opacity="0.3"/>`;
    case 'fort':
      return `<rect x="140" y="250" width="520" height="160" rx="6" fill="#071f14" stroke="${accent}" stroke-opacity="0.4"/>
              <path d="M140 250 L180 250 L180 225 L220 225 L220 250 L270 250 L270 225 L310 225 L310 250 L500 250 L500 225 L540 225 L540 250 L660 250" stroke="${accent}" stroke-width="3" fill="none" opacity="0.6"/>`;
    case 'road':
      return `<path d="M0 410 Q280 330 460 350 T800 290 L800 450 L0 450 Z" fill="#05170f"/>
              <path d="M180 450 L380 310 L430 310 L620 450 Z" fill="#0a281a" stroke="${accent}" stroke-opacity="0.45"/>
              <line x1="405" y1="320" x2="405" y2="440" stroke="${accent}" stroke-width="3" stroke-dasharray="14 10" opacity="0.7"/>`;
    default:
      return `<path d="M0 380 Q240 310 480 355 T800 325 L800 450 L0 450 Z" fill="#061910"/>
              <path d="M620 380 C625 270 650 200 685 150 M685 150 C645 145 615 165 595 190 M685 150 C715 135 745 150 765 175 M685 150 C665 110 635 100 605 112" stroke="${accent}" stroke-width="3.5" fill="none" opacity="0.65"/>`;
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function ensureSeedImages() {
  const dir = path.resolve(process.cwd(), 'public', 'seed-images');
  fs.mkdirSync(dir, { recursive: true });
  for (const spec of ART_SPECS) {
    const outPath = path.join(dir, spec.file);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${spec.c1}"/>
      <stop offset="100%" stop-color="${spec.c2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="72%" cy="24%" r="55%">
      <stop offset="0%" stop-color="${spec.accent}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${spec.c1}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="450" fill="url(#bg)"/>
  <rect width="800" height="450" fill="url(#glow)"/>
  ${motifPath(spec.motif, spec.accent)}
  <rect x="36" y="34" width="268" height="30" rx="15" fill="#03120b" fill-opacity="0.72" stroke="${spec.accent}" stroke-opacity="0.45"/>
  <text x="170" y="53" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="600" fill="${spec.accent}" text-anchor="middle" letter-spacing="1.2">SRI LANKA • A TO Z TOUR GUIDE</text>
  <text x="40" y="366" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="700" fill="#f8fafc">${escapeXml(spec.title)}</text>
  <text x="40" y="398" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="500" fill="#cbd5e1">${escapeXml(spec.sub)}</text>
</svg>`;
    fs.writeFileSync(outPath, svg, 'utf8');
  }
}
