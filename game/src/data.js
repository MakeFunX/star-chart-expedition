// The expedition's content, all generated from original word lists in code:
// 12 galaxies x 5 planets = 60 named planets, 24 stations, 8 anomaly types,
// 36 codex discoveries, 9 tech upgrades and a 120-badge ladder. The counts the
// title promises are the counts built here.
import { WORLD } from './config.js';
import { pick } from './random.js';

export const GALAXY_NAMES = [
  'Auric Veil', 'Cobalt Drift', 'Ember Hollow', 'Verdant Reach',
  'Glass Tide', 'Iron Bloom', 'Mistral Crown', 'Opal Deep',
  'Saffron Expanse', 'Coral Arc', 'Umbral Reef', 'Zenith Wilds',
];

export const BIOMES = [
  { name: 'Ocean', color: '#2b9fd8', land: '#bfe9d8', ground: '#cdeffb' },
  { name: 'Jungle', color: '#2fae5f', land: '#d9f2c0', ground: '#e4f7cf' },
  { name: 'Desert', color: '#e8b64c', land: '#f7e3ac', ground: '#fdf0cd' },
  { name: 'Ice', color: '#a8dcf0', land: '#ffffff', ground: '#eefaff' },
  { name: 'Volcanic', color: '#e06a3b', land: '#f5c6a8', ground: '#fde3d2' },
  { name: 'Crystal', color: '#9a6fe0', land: '#e2d4fb', ground: '#f1eaff' },
  { name: 'Marsh', color: '#6fae7a', land: '#d5ecc8', ground: '#e9f6dc' },
  { name: 'Savanna', color: '#d9a441', land: '#f3dfae', ground: '#fbf0d4' },
  { name: 'Tundra', color: '#7fb8c9', land: '#e8f4f6', ground: '#f2fbfc' },
  { name: 'Reef', color: '#e07a9a', land: '#fbd9e4', ground: '#fdeef3' },
];

const NAME_PRE = ['Ael', 'Bor', 'Cal', 'Dor', 'Eli', 'Fen', 'Gal', 'Hal', 'Ilo', 'Jor', 'Kel', 'Lor', 'Mir', 'Nor', 'Osk', 'Pel', 'Quin', 'Ral', 'Sel', 'Tor', 'Ulm', 'Vel', 'Wyn', 'Xan', 'Yor', 'Zel', 'Ash', 'Bry', 'Cor', 'Dra'];
const NAME_SUF = ['ara', 'ion', 'os', 'une', 'ek', 'ia', 'or', 'an', 'is', 'um', 'eth', 'ora'];

export const ANOMALIES = [
  { id: 'solar', name: 'SOLAR STORM', color: '#ff7a1a', shieldDrain: 9, fuelDrain: 0, drag: 0, hint: 'Slingshot or dock to escape!' },
  { id: 'vortex', name: 'GRAVITY VORTEX', color: '#8a4fd3', shieldDrain: 5, fuelDrain: 2, drag: 0.7, hint: 'Boost out through a gravity ring!' },
  { id: 'comet', name: 'COMET RAIN', color: '#2b7fe0', shieldDrain: 7, fuelDrain: 0, drag: 0, hint: 'Keep moving — dock at a station!' },
  { id: 'radiation', name: 'RADIATION BELT', color: '#d92b2b', shieldDrain: 11, fuelDrain: 0, drag: 0, hint: 'Leave the belt or dock fast!' },
  { id: 'icefog', name: 'ICE FOG', color: '#19a7c9', shieldDrain: 4, fuelDrain: 3, drag: 0.5, hint: 'Fuel is icing — slingshot away!' },
  { id: 'magnetic', name: 'MAGNETIC STORM', color: '#e0a11e', shieldDrain: 6, fuelDrain: 1, drag: 0.4, hint: 'Steering is rough — dock to reset!' },
  { id: 'reef', name: 'DARK REEF', color: '#3b4a8c', shieldDrain: 8, fuelDrain: 0, drag: 0.3, hint: 'Thread out or slingshot clear!' },
  { id: 'ripple', name: 'TIME RIPPLE', color: '#c94fd3', shieldDrain: 5, fuelDrain: 2, drag: 0.6, hint: 'Ride a gravity ring out of it!' },
];

const SPECIES_ADJ = ['Glass', 'Ember', 'Mist', 'Coral', 'Iron', 'Velvet', 'Solar', 'Lunar', 'Amber', 'Thorn', 'Drift', 'Echo'];
const SPECIES_NOUN = ['Moth', 'Ray', 'Beetle', 'Fern', 'Jelly', 'Fox', 'Crab', 'Bloom', 'Serpent', 'Owl', 'Mole', 'Star'];
const RELICS = [
  'Sun Astrolabe', 'Tide Compass', 'Star Abacus', 'Gravity Bell', 'Echo Tablet', 'Orbit Loom',
  'Comet Lens', 'Void Chime', 'Aurora Prism', 'Drift Anchor', 'Signal Harp', 'Moon Sextant',
  'Ember Reliquary', 'Storm Jar', 'Reef Crown', 'Chart Stone', 'Pulse Drum', 'Sky Key',
];
const FLAVOR = [
  'Glows softly when a ship passes overhead.',
  'Sings in two notes at local dawn.',
  'Older than every chart in this galaxy.',
  'Drinks starlight and sheds warm dust.',
  'Points always toward the galaxy core.',
  'Hums louder near gravity rings.',
  'Leaves spiral tracks in the regolith.',
  'Warm to the touch, even in shadow.',
  'Folds itself away when startled.',
  'Mirrors the colours of nearby planets.',
  'Counts passing comets, one chime each.',
  'Smells faintly of rain and copper.',
];

/** The 36 codex discoveries: 18 species and 18 relics, interleaved. */
export function buildCodex() {
  const entries = [];
  for (let i = 0; i < 18; i += 1) {
    entries.push({
      kind: 'SPECIES',
      name: `${SPECIES_ADJ[i % 12]} ${SPECIES_NOUN[(i * 5 + 3) % 12]}`,
      flavor: FLAVOR[i % 12],
      hue: (i * 47) % 360,
    });
    entries.push({ kind: 'RELIC', name: RELICS[i], flavor: FLAVOR[(i + 6) % 12], hue: (i * 83 + 40) % 360 });
  }
  return entries; // 36
}

export const TECH = [
  { id: 'tank', name: 'Extended Fuel Tank', desc: '+50 max fuel', cost: { ore: 20 } },
  { id: 'shield', name: 'Reinforced Shield', desc: '+50 max shield', cost: { ice: 20 } },
  { id: 'engine', name: 'Ion Engine', desc: '+25% top speed', cost: { ore: 15, ice: 10 } },
  { id: 'scanner', name: 'Deep Scanner', desc: 'Galaxy cores glow on the map', cost: { sample: 12 } },
  { id: 'tuner', name: 'Slingshot Tuner', desc: '+10% slingshot boost & fuel', cost: { ore: 18 } },
  { id: 'wheels', name: 'Rover All-Terrain', desc: '+40% rover speed, hazard resist', cost: { ice: 14 } },
  { id: 'scoop', name: 'Cargo Scoop', desc: '+50% surface pickups', cost: { sample: 16 } },
  { id: 'repair', name: 'Auto-Repair', desc: 'Shield slowly regenerates', cost: { ice: 20, sample: 10 } },
  { id: 'resonator', name: 'Core Resonator', desc: 'Core samples grant bonus samples', cost: { sample: 25 } },
];

/** 120 badges: 10 expedition stats x 12 tiers each. */
const BADGE_STATS = [
  { key: 'landings', label: 'Landings', tiers: [1, 2, 3, 5, 8, 12, 18, 25, 35, 45, 55, 60] },
  { key: 'slingshots', label: 'Slingshots', tiers: [1, 3, 5, 8, 12, 18, 25, 35, 50, 70, 90, 120] },
  { key: 'cores', label: 'Galaxy Cores', tiers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { key: 'codex', label: 'Codex Entries', tiers: [1, 3, 5, 8, 11, 14, 18, 22, 26, 30, 33, 36] },
  { key: 'anomalies', label: 'Anomalies Survived', tiers: [1, 2, 3, 4, 6, 8, 10, 13, 16, 20, 25, 30] },
  { key: 'pickups', label: 'Surface Pickups', tiers: [1, 5, 10, 18, 28, 40, 55, 72, 92, 115, 140, 170] },
  { key: 'tech', label: 'Tech Upgrades', tiers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 9] },
  { key: 'galaxies', label: 'Galaxies Visited', tiers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { key: 'distance', label: 'Distance Flown', tiers: [200, 500, 900, 1400, 2000, 2800, 3800, 5000, 6500, 8500, 11000, 15000] },
  { key: 'resources', label: 'Resources Collected', tiers: [10, 30, 60, 100, 150, 210, 280, 360, 450, 550, 670, 800] },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function buildBadges() {
  const badges = [];
  for (const stat of BADGE_STATS) {
    stat.tiers.forEach((need, tier) => {
      badges.push({ name: `${stat.label} ${ROMAN[tier]}`, stat: stat.key, need });
    });
  }
  return badges; // 10 x 12 = 120
}

export function countBadges(badges, stats) {
  let earned = 0;
  for (const badge of badges) if ((stats[badge.stat] ?? 0) >= badge.need) earned += 1;
  return earned;
}

const STATION_WORDS = ['Aurora', 'Beacon', 'Harbor', 'Lantern', 'Meridian', 'Northlight', 'Relay', 'Signal', 'Summit', 'Wayfarer', 'Anchor', 'Lookout'];

/**
 * Build the universe: 12 galaxy clusters on a 4x3 grid, 5 planets each (60),
 * 2 stations each (24). Planet 0 of each galaxy carries its galaxy core.
 */
export function buildUniverse(random) {
  const galaxies = [];
  const planets = [];
  const stations = [];
  const usedNames = new Set();
  for (let g = 0; g < 12; g += 1) {
    const cx = 480 + (g % 4) * 920;
    const cy = 440 + Math.floor(g / 4) * 840;
    galaxies.push({ id: g, name: GALAXY_NAMES[g], x: cx, y: cy });
    for (let i = 0; i < 5; i += 1) {
      let name = pick(random, NAME_PRE) + pick(random, NAME_SUF);
      let guard = 0;
      while (usedNames.has(name) && guard < 40) {
        name = pick(random, NAME_PRE) + pick(random, NAME_SUF);
        guard += 1;
      }
      if (usedNames.has(name)) name = `${name} ${g + 1}-${i + 1}`;
      usedNames.add(name);
      const angle = i * 2.399 + g * 0.7 + random() * 0.5;
      const dist = i === 0 ? 120 : 170 + i * 62 + random() * 50;
      const biome = BIOMES[Math.floor(random() * BIOMES.length) % BIOMES.length];
      planets.push({
        id: g * 5 + i,
        galaxy: g,
        name: i === 0 ? `${name} Prime` : name,
        x: Math.min(WORLD.width - 120, Math.max(120, cx + Math.cos(angle) * dist)),
        y: Math.min(WORLD.height - 120, Math.max(120, cy + Math.sin(angle) * dist)),
        r: i === 0 ? 74 : 44 + random() * 26,
        biome,
        core: i === 0,
        ringed: random() < 0.3,
        codexIdx: (g * 5 + i) % 36,
        seed: Math.floor(random() * 100000),
      });
    }
    for (let s = 0; s < 2; s += 1) {
      const anchor = planets[g * 5 + (s === 0 ? 1 : 3)];
      stations.push({
        id: g * 2 + s,
        galaxy: g,
        name: `${STATION_WORDS[(g * 2 + s) % 12]} Station ${g + 1}${s === 0 ? 'A' : 'B'}`,
        x: Math.min(WORLD.width - 90, Math.max(90, anchor.x + (s === 0 ? 130 : -140))),
        y: Math.min(WORLD.height - 90, Math.max(90, anchor.y + (s === 0 ? -90 : 100))),
      });
    }
  }
  return { galaxies, planets, stations };
}

/** A fixed decorative starfield in world coordinates (bright sparkles on the light sky). */
export function buildStars(random, count = 260) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 1 + random() * 2.2, tw: random() * Math.PI * 2 });
  }
  return stars;
}
