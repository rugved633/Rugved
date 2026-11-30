import {
  BeardStyleId,
  BusinessSpec,
  CharacterId,
  CharacterProfile,
  DailyMissionCategory,
  DailyMissionItem,
  DailyMissionsState,
  DistrictId,
  GangLoyaltyHudState,
  HairStyleId,
  HeistSpec,
  OutfitOption,
  StreetRaceSpec,
  VehicleType,
  WeaponId,
  WeaponSpec,
  WeaponUpgradeLevels,
  WeaponUpgradeStat,
  WorldLocation,
} from './types';

// Playable big-city world spans roughly [-490, 490] with coastal sea & Sahyadri hills
export const WORLD_RADIUS = 520;
export const WATER_LEVEL = -0.35;

/**
 * Deterministic terrain height function so every building, tree, prop, road,
 * pedestrian, and vehicle sits flush on the ground with zero floating!
 */
export function groundHeightAt(x: number, z: number): number {
  // Island across the southeast bay centered at (165, 165), radius ~52
  const dxIsland = x - 165;
  const dzIsland = z - 165;
  const distIsland = Math.hypot(dxIsland, dzIsland);
  if (distIsland < 56) {
    const t = Math.max(0, 1 - distIsland / 56);
    const hill = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 1.4;
    if (distIsland < 40) return 0.4 + hill * 0.4;
    return -1.4 + t * 2.2;
  }

  // Bay / Ocean on the East (x > coastX) and South (extends further south on the west harbor peninsula)
  const coastX = 95 + Math.sin(z * 0.025) * 12;
  const harborExt = x < -20 ? Math.min(1, (-20 - x) / 40) * 105 : 0;
  const coastZ = 105 + harborExt + Math.cos(x * 0.025) * 10;

  if (x > coastX || z > coastZ) {
    const overX = Math.max(0, x - coastX);
    const overZ = Math.max(0, z - coastZ);
    const seaDist = Math.hypot(overX, overZ);
    // Gentle beach slope down to deep sea floor (-14)
    return Math.max(-14, 0.25 - seaDist * 0.22);
  }

  // Beach strip near coast (flat sandy elevation)
  if (x > coastX - 18 || z > coastZ - 18) {
    return 0.05;
  }

  // Rolling countryside & Sahyadri mountains along far outer perimeter (r > 365)
  const r = Math.hypot(x, z);
  if (r > 365) {
    const rim = (r - 365) * 0.24;
    const ridge = Math.sin(x * 0.035) * Math.cos(z * 0.035) * 4.0;
    return Math.min(34, rim + Math.max(0, ridge));
  }

  // Gentle Konkan village hills tucked cleanly between Downtown & West End (-135..-76, -24..64)
  if (x > -135 && x < -76 && z > -24 && z < 64) {
    return (
      Math.max(0, Math.sin((x + 110) * 0.035) * Math.cos(z * 0.035)) * 1.4
    );
  }

  // Flat urban, cyber city, west end, harbor & airport/railway grade
  return 0;
}

export function getDistrictAt(x: number, z: number): { id: DistrictId; label: string } {
  const distIsland = Math.hypot(x - 165, z - 165);
  if (distIsland < 52) return { id: 'island', label: 'Mafia Island' };
  const h = groundHeightAt(x, z);
  if (h < WATER_LEVEL - 0.5) return { id: 'deepsea', label: 'Arabian Sea (Deep Water)' };
  if (z < -165 && x > -270 && x < 92) return { id: 'cyber_city', label: 'BKC Cyber City' };
  if (x < -168 && z >= -165 && z <= 95) return { id: 'west_end', label: 'West End & Film City' };
  if (z > 95 && x < -25) return { id: 'south_harbor', label: 'Worli Harbor & Tech Docks' };
  if (x > 66 && z > -165 && z < 105) return { id: 'beach', label: 'Juhu Palm Beach & Strip' };
  if (x > -35 && x < 75 && z < -85 && z >= -165) return { id: 'airport', label: 'Bharat Intl. Airport' };
  if (x < -75 && x >= -168 && z < -70 && z >= -165) return { id: 'military', label: 'Fortress Military Base' };
  if (x < -64 && x >= -168 && z < -34 && z > -71) {
    return { id: 'neon_city', label: 'Neon City Boulevard' };
  }
  if (x > -140 && x < 0 && z > 66 && z <= 95) return { id: 'railway', label: 'Central Railway Junction' };
  if (x < -70 && x >= -168 && z >= -34 && z <= 70) return { id: 'village', label: 'Konkan Desi Village' };
  return { id: 'downtown', label: 'Mumbai Metro Downtown' };
}

export const CHARACTERS: Record<CharacterId, CharacterProfile> = {
  rugved: {
    id: 'rugved',
    name: 'Rugved',
    role: 'Syndicate Mastermind',
    traitLabel: 'Tactical Mastermind',
    traitSummary: '+18% Reload · Wide Aim-Lock · Precision ADS',
    controllerStats: {
      moveSpeedMult: 1.0,
      sprintSpeedMult: 1.03,
      jumpForceMult: 1.0,
      reloadSpeedMult: 1.18,
      aimLockCosBonus: 0.045,
      meleeDamageMult: 1.0,
      vehicleAccelMult: 1.0,
      vehicleTurnMult: 1.0,
    },
    wifeName: 'Ananya',
    wifeTrait: 'Architect & Art Curator — Loves sunset coastal drives & penthouse evenings.',
    homeName: 'Skyline Penthouse',
    homePos: [-12, 42],
    defaultColor: 0xd93829, // Crimson-gold leather jacket
    accentColor: 0xf4b41a,
    pantsColor: 0x1e2530,
    skinColor: 0xc68b59,
  },
  vinod: {
    id: 'vinod',
    name: 'Vinod',
    role: 'Street Enforcer',
    traitLabel: 'Street Enforcer',
    traitSummary: '+14% Sprint & Drive Accel · +25% Melee Strike',
    controllerStats: {
      moveSpeedMult: 1.06,
      sprintSpeedMult: 1.14,
      jumpForceMult: 1.1,
      reloadSpeedMult: 1.0,
      aimLockCosBonus: 0.0,
      meleeDamageMult: 1.25,
      vehicleAccelMult: 1.14,
      vehicleTurnMult: 1.1,
    },
    wifeName: 'Meera',
    wifeTrait: 'Tech Designer & Motorsport Fan — Loves beach club nights & fast bikes.',
    homeName: 'Seaface Villa',
    homePos: [62, 58],
    defaultColor: 0x16805c, // Emerald tactical bomber
    accentColor: 0x38bdf8,
    pantsColor: 0x181c24,
    skinColor: 0xb87b4b,
  },
};

export interface RivalTurfZone {
  id: string;
  factionName: string;
  x: number;
  z: number;
  radius: number;
  hostileOnSight: boolean;
  jacketColor: number;
  pantsColor: number;
  accentColor: number;
  count: number;
}

export const RIVAL_TURFS: RivalTurfZone[] = [
  {
    id: 'mafia_island_cartel',
    factionName: 'Mafia Island Cartel',
    x: 165,
    z: 168,
    radius: 46,
    hostileOnSight: true,
    jacketColor: 0x18181b,
    pantsColor: 0x09090b,
    accentColor: 0xef4444,
    count: 5,
  },
  {
    id: 'fortress_rogue_militia',
    factionName: 'Fortress Rogue Militia',
    x: -108,
    z: -96,
    radius: 32,
    hostileOnSight: true,
    jacketColor: 0x3f4d36,
    pantsColor: 0x2a3324,
    accentColor: 0x84cc16,
    count: 4,
  },
  {
    id: 'worli_docks_syndicate',
    factionName: 'Worli Docks Syndicate',
    x: -130,
    z: 184,
    radius: 34,
    hostileOnSight: false,
    jacketColor: 0x7f1d1d,
    pantsColor: 0x111827,
    accentColor: 0xf97316,
    count: 4,
  },
  {
    id: 'west_end_cobras',
    factionName: 'West End Cobras',
    x: -206,
    z: 24,
    radius: 32,
    hostileOnSight: false,
    jacketColor: 0x581c87,
    pantsColor: 0x18181b,
    accentColor: 0xc084fc,
    count: 3,
  },
  {
    id: 'bkc_shadow_crew',
    factionName: 'BKC Shadow Crew',
    x: -64,
    z: -244,
    radius: 30,
    hostileOnSight: false,
    jacketColor: 0x0f172a,
    pantsColor: 0x1e293b,
    accentColor: 0x38bdf8,
    count: 3,
  },
];

export const OUTFITS: OutfitOption[] = [
  { id: 'classic', label: 'Street Classic', jacketColor: 0xd93829, pantsColor: 0x1e2530, price: 0 },
  { id: 'royal_kurta', label: 'Royal Bandhgala Gold', jacketColor: 0xf4b41a, pantsColor: 0x141418, price: 2500 },
  { id: 'midnight_suit', label: 'Syndicate Tuxedo', jacketColor: 0x141821, pantsColor: 0x0f1218, price: 4500 },
  { id: 'emerald_tactical', label: 'Commando Emerald', jacketColor: 0x16805c, pantsColor: 0x202826, price: 3200 },
  { id: 'miami_sunset', label: 'Coastal Linen White', jacketColor: 0xf1efe8, pantsColor: 0x3b4d63, price: 2800 },
  { id: 'cyber_neon', label: 'Neon Vice Violet', jacketColor: 0x7c3aed, pantsColor: 0x12131c, price: 5000 },
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fists: { id: 'fists', name: 'Combat Fists', damage: 28, fireRate: 0.42, range: 3.2, magSize: 0, reloadTime: 0, price: 0, color: '#f59e0b' },
  pistol: { id: 'pistol', name: '9mm Tactical Pistol', damage: 42, fireRate: 0.28, range: 52, magSize: 12, reloadTime: 1.1, price: 800, color: '#38bdf8' },
  rifle: { id: 'rifle', name: 'AK-Syndicate Rifle', damage: 55, fireRate: 0.13, range: 75, magSize: 30, reloadTime: 1.55, price: 3500, color: '#ef4444' },
  sniper: { id: 'sniper', name: 'Long-Range Marksman', damage: 130, fireRate: 0.75, range: 135, magSize: 6, reloadTime: 1.85, price: 7500, color: '#a855f7' },
};

export const MAX_WEAPON_UPGRADE_LEVEL = 3;

export function createDefaultWeaponUpgrades(): Record<WeaponId, WeaponUpgradeLevels> {
  return {
    fists: { magLevel: 0, reloadLevel: 0, damageLevel: 0 },
    pistol: { magLevel: 0, reloadLevel: 0, damageLevel: 0 },
    rifle: { magLevel: 0, reloadLevel: 0, damageLevel: 0 },
    sniper: { magLevel: 0, reloadLevel: 0, damageLevel: 0 },
  };
}

export function getUpgradedWeaponStats(
  id: WeaponId,
  levels?: WeaponUpgradeLevels,
): { damage: number; magSize: number; reloadTime: number; fireRate: number; range: number } {
  const base = WEAPONS[id];
  const dmgLv = levels?.damageLevel ?? 0;
  const magLv = levels?.magLevel ?? 0;
  const relLv = levels?.reloadLevel ?? 0;

  const damage = Math.round(base.damage * (1 + dmgLv * 0.18));
  const magSize =
    base.magSize > 0 ? Math.max(1, Math.round(base.magSize * (1 + magLv * 0.25))) : 0;
  const reloadTime =
    base.reloadTime > 0
      ? Number((base.reloadTime * Math.max(0.48, 1 - relLv * 0.16)).toFixed(2))
      : 0;

  return {
    damage,
    magSize,
    reloadTime,
    fireRate: base.fireRate,
    range: base.range,
  };
}

export function getWeaponUpgradeCost(
  id: WeaponId,
  stat: WeaponUpgradeStat,
  currentLevel: number,
): number {
  const tierMult = id === 'sniper' ? 2.1 : id === 'rifle' ? 1.55 : id === 'pistol' ? 1.0 : 0.75;
  const statBase = stat === 'damage' ? 950 : stat === 'mag' ? 700 : 650;
  const levelMult = 1 + currentLevel * 0.75;
  return Math.round((statBase * tierMult * levelMult) / 50) * 50;
}

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  supercar: 'Vortex V12 Supercar',
  sedan: 'Bavaria Executive Sedan',
  suv: 'Thar 4x4 Overland SUV',
  muscle: 'Stallion GT Muscle Car',
  taxi: 'Mumbai Kaali-Peeli Taxi',
  autorickshaw: 'Bajaj City Auto-Rickshaw',
  bus: 'Bharat City Coach Bus',
  bike: 'Hayabusa Street Bike',
  police: 'Interceptor Police Cruiser',
  helicopter: 'Garuda Chopper',
  airplane: 'Bharat Executive Jet',
  horse: 'Marwari Stallion',
  submarine: 'Nautilus Deep Sub',
};

export const HAIRSTYLES: { id: HairStyleId; label: string; price: number }[] = [
  { id: 'pompadour', label: 'Hero Pompadour Fade', price: 0 },
  { id: 'undercut', label: 'Mumbai Slick Undercut', price: 350 },
  { id: 'spiky', label: 'Textured Street Spikes', price: 400 },
  { id: 'long_waves', label: 'Bollywood Long Waves', price: 550 },
  { id: 'buzz', label: 'Tactical Buzz Cut', price: 200 },
];

export const BEARDS: { id: BeardStyleId; label: string; price: number }[] = [
  { id: 'clean', label: 'Clean Shaven', price: 0 },
  { id: 'stubble', label: 'Designer Stubble', price: 180 },
  { id: 'goatee', label: 'Syndicate Goatee', price: 280 },
  { id: 'full_beard', label: 'Royal Full Beard', price: 400 },
];

export const HAIR_COLORS: { name: string; hex: number }[] = [
  { name: 'Jet Black', hex: 0x161412 },
  { name: 'Espresso Brown', hex: 0x3f2718 },
  { name: 'Ash Blonde', hex: 0xc2a36b },
  { name: 'Silver Fox', hex: 0xcbd5e1 },
  { name: 'Crimson Dye', hex: 0xbe123c },
];

export const BUSINESSES: BusinessSpec[] = [
  {
    id: 'garage_biz',
    name: 'Desi Customs Garage',
    category: 'Auto Empire',
    cost: 8000,
    incomePerTick: 450,
    district: 'Downtown',
    description: 'Customizes supercars & bikes for high-paying VIP clients.',
  },
  {
    id: 'car_dealer',
    name: 'Bombay Exotic Motors',
    category: 'Car Dealership',
    cost: 15000,
    incomePerTick: 900,
    district: 'Downtown',
    description: 'Luxury import showroom generating steady syndicate profits.',
  },
  {
    id: 'construction_co',
    name: 'Skyline Builders Ltd.',
    category: 'Construction',
    cost: 22000,
    incomePerTick: 1400,
    district: 'Metro Tower',
    description: 'High-rise development contracts across the waterfront.',
  },
  {
    id: 'tech_office',
    name: 'Zero-Day Cyber Office',
    category: 'Tech & Security',
    cost: 18000,
    incomePerTick: 1100,
    district: 'Downtown',
    description: 'Kabir’s server farm & fintech front company.',
  },
  {
    id: 'beach_club',
    name: 'Juhu Sunset Club',
    category: 'Nightlife & Hotel',
    cost: 12000,
    incomePerTick: 720,
    district: 'Palm Beach',
    description: 'Poolside resort, music lounge & coastal party venue.',
  },
  {
    id: 'shop_chain',
    name: 'Bazaar Retail Mart',
    category: 'Shops & Mall',
    cost: 10000,
    incomePerTick: 580,
    district: 'Downtown',
    description: 'Electronics, fashion & gold trading outlets.',
  },
];

export const HEISTS: HeistSpec[] = [
  {
    id: 'bank_heist',
    title: 'Reserve Bank Vault',
    target: 'Reserve Bank of Bharat',
    loot: 'Gold Bullion & Cash Reserves',
    reward: 25000,
    wantedGain: 3,
    pos: [14, -22],
    kind: 'heist_bank',
    briefing: 'Kabir has looped the CCTV. Breach the vault perimeter, hold position to crack the lock, and escape the cops!',
  },
  {
    id: 'museum_heist',
    title: 'Royal Diamond & Art Caper',
    target: 'National Art & Diamond Museum',
    loot: 'High-Cost Paintings & Diamonds',
    reward: 32000,
    wantedGain: 3,
    pos: [-34, -18],
    kind: 'heist_museum',
    briefing: 'Steal the priceless Mughal painting & Crown Diamond from the glass rotunda before police lock down the plaza.',
  },
  {
    id: 'mall_heist',
    title: 'Grand Bazaar Jewelry Raid',
    target: 'Bazaar Mall & Gold Souk',
    loot: '24K Gold & Luxury Watches',
    reward: 12000,
    wantedGain: 2,
    pos: [28, 18],
    kind: 'heist_mall',
    briefing: 'Fast smash-and-grab at the central shopping plaza. Quick payout with moderate police heat.',
  },
  {
    id: 'island_heist',
    title: 'Mafia Island Contraband',
    target: 'Offshore Mafia Villa',
    loot: 'Syndicate Gold Crates',
    reward: 40000,
    wantedGain: 4,
    pos: [165, 162],
    kind: 'heist_island',
    briefing: 'Fly a chopper or ride the submarine across the bay to raid the rival Mafia Boss’s island compound!',
  },
  {
    id: 'sub_heist',
    title: 'Sunken Treasure Vault',
    target: 'Deep Sea Wreckage',
    loot: 'Sunken Diamond & Gold Chests',
    reward: 28000,
    wantedGain: 1,
    pos: [130, 88],
    kind: 'heist_sub',
    briefing: 'Board the Nautilus Submarine at the pier and dive deep below the waves to salvage sunken gold.',
  },
  {
    id: 'cyber_heist',
    title: 'BKC Cyber Exchange Server Heist',
    target: 'BKC Stock Exchange Tower',
    loot: 'Encrypted Bearers & Crypto Cold Keys',
    reward: 36000,
    wantedGain: 3,
    pos: [24, -218],
    kind: 'heist_cyber',
    briefing: 'Infiltrate the towering Bandra-Kurla Cyber City skyline, crack the server vault, and escape down the expressway!',
  },
];

export interface MapDistrictInfo {
  id: DistrictId;
  name: string;
  hindiTag: string;
  x: number;
  z: number;
  highlights: string[];
  color: string;
}

export const MAP_DISTRICTS: MapDistrictInfo[] = [
  {
    id: 'downtown',
    name: 'Mumbai Metro & Nariman Core',
    hindiTag: 'महानगर केंद्र',
    x: 0,
    z: -10,
    highlights: [
      'Rugved City Tower (LED TV & Poster)',
      'Rugved & Vinod Gang Base',
      'Reserve Bank Vault',
      'Diamond Museum',
      'Grand Bazaar Mall',
    ],
    color: '#f59e0b',
  },
  {
    id: 'beach',
    name: 'Juhu Palm Beach & Gateway Promenade',
    hindiTag: 'समुद्र तट',
    x: 78,
    z: 16,
    highlights: ['Gateway of Bharat Arch', 'Seaface Villa', 'Fitness & Pool Club', 'Cricket & Football Ground'],
    color: '#06b6d4',
  },
  {
    id: 'village',
    name: 'Konkan Desi Village & Sahyadri Hills',
    hindiTag: 'कोंकण ग्राम',
    x: -104,
    z: 28,
    highlights: ['Heritage Sandstone Mandir', 'Marwari Horse Stables', 'Chai Tapri & Village Huts', 'Western Ghats Cliffs'],
    color: '#22c55e',
  },
  {
    id: 'airport',
    name: 'Bharat International Airport',
    hindiTag: 'अंतर्राष्ट्रीय विमानतल',
    x: 22,
    z: -118,
    highlights: ['Jet Runway', 'Garuda Helipad', 'Air Traffic Control Tower', 'Commercial Airliner'],
    color: '#38bdf8',
  },
  {
    id: 'railway',
    name: 'Central Railway Junction',
    hindiTag: 'रेलवे जंक्शन',
    x: -36,
    z: 78,
    highlights: ['Express Train Line', 'Grand Red Canopy Platform', 'Bharat City Coach Bus Depot'],
    color: '#ef4444',
  },
  {
    id: 'military',
    name: 'Fortress Military Cantonment',
    hindiTag: 'सैन्य छावनी',
    x: -115,
    z: -108,
    highlights: ['Command Bunker', 'Rotating Radar Array', 'Restricted Garrison'],
    color: '#84cc16',
  },
  {
    id: 'island',
    name: 'Mafia Island & Sea Link Bridge',
    hindiTag: 'माफिया द्वीप',
    x: 165,
    z: 162,
    highlights: ['Cable-Stayed Sea Link', 'Mafia Boss Villa', 'Contraband Gold Vault'],
    color: '#f43f5e',
  },
  {
    id: 'deepsea',
    name: 'Arabian Sea & Sunken Wreck',
    hindiTag: 'अरब सागर',
    x: 126,
    z: 82,
    highlights: ['Submarine Pier', 'Deep Sea Treasure Chests'],
    color: '#22d3ee',
  },
  {
    id: 'neon_city',
    name: 'Neon City Boulevard',
    hindiTag: 'नियॉन महानगर',
    x: -112,
    z: -55,
    highlights: ['Illuminated Skyscrapers', 'Neon Streetlights & Crosswalks', 'Moonlit Skyline View', 'Boulevard Cruisers'],
    color: '#66ccff',
  },
  {
    id: 'cyber_city',
    name: 'BKC Cyber City & Financial Skyline',
    hindiTag: 'साइबर महानगर',
    x: -18,
    z: -218,
    highlights: ['BKC Stock Exchange Tower', '55m Glass Megatowers', 'Cyber Central Plaza', 'North Express Highway'],
    color: '#38bdf8',
  },
  {
    id: 'west_end',
    name: 'West End & Bollywood Film City',
    hindiTag: 'फ़िल्म सिटी पश्चिम',
    x: -216,
    z: 8,
    highlights: ['Bollywood Film City Studios', 'West End Luxury Towers', 'West End Railway Terminus', 'Film City Outer Ring'],
    color: '#c084fc',
  },
  {
    id: 'south_harbor',
    name: 'Worli Harbor Docks & Tech Park',
    hindiTag: 'वरली बंदरगाह',
    x: -130,
    z: 162,
    highlights: ['Worli Container Port', 'Industrial Gantry Cranes', 'Lower Parel Tech Hub', 'Waterfront Highway'],
    color: '#fb923c',
  },
];

export const WORLD_LOCATIONS: WorldLocation[] = [
  { id: 'loc_bank', label: 'Reserve Bank', kind: 'heist_bank', district: 'downtown', x: 14, z: -22, radius: 7, color: '#f59e0b' },
  { id: 'loc_museum', label: 'Diamond Museum', kind: 'heist_museum', district: 'downtown', x: -34, z: -18, radius: 7, color: '#38bdf8' },
  { id: 'loc_mall', label: 'Grand Bazaar Mall', kind: 'heist_mall', district: 'downtown', x: 28, z: 18, radius: 7, color: '#ec4899' },
  { id: 'loc_island', label: 'Mafia Island Villa', kind: 'heist_island', district: 'island', x: 165, z: 162, radius: 8, color: '#ef4444' },
  { id: 'loc_sub', label: 'Sunken Vault', kind: 'heist_sub', district: 'deepsea', x: 130, z: 88, radius: 9, color: '#22d3ee' },
  { id: 'loc_cyber_heist', label: 'BKC Stock Exchange', kind: 'heist_cyber', district: 'cyber_city', x: 24, z: -218, radius: 8.5, color: '#38bdf8' },
  { id: 'loc_gun', label: 'Ammu-Bazaar Gun Shop', kind: 'gun_shop', district: 'downtown', x: -16, z: 14, radius: 6.2, color: '#f97316' },
  { id: 'loc_dress', label: 'Tailor & Fashion Store', kind: 'dress_shop', district: 'downtown', x: 16, z: 12, radius: 6.2, color: '#a855f7' },
  { id: 'loc_barber', label: 'Bombay 3D Barbershop', kind: 'barbershop', district: 'downtown', x: -16, z: -2, radius: 6.2, color: '#ef4444' },
  { id: 'loc_garage', label: 'Desi Mod Garage', kind: 'car_garage', district: 'downtown', x: 42, z: -14, radius: 6.5, color: '#3b82f6' },
  { id: 'loc_home_r', label: "Rugved's Penthouse", kind: 'home_rugved', district: 'downtown', x: -12, z: 42, radius: 6, color: '#10b981' },
  { id: 'loc_home_v', label: "Vinod's Sea Villa", kind: 'home_vinod', district: 'beach', x: 62, z: 58, radius: 6, color: '#10b981' },
  { id: 'loc_school', label: 'Driving & College Hub', kind: 'driving_school', district: 'downtown', x: -46, z: 24, radius: 6, color: '#eab308' },
  { id: 'loc_gym', label: 'Fitness & Pool Club', kind: 'gym_club', district: 'beach', x: 76, z: 16, radius: 6, color: '#14b8a6' },
  { id: 'loc_sports', label: 'Cricket & Football Ground', kind: 'sports_ground', district: 'beach', x: 72, z: -28, radius: 8, color: '#22c55e' },
  { id: 'loc_hospital', label: 'City Care Hospital', kind: 'hospital', district: 'downtown', x: -42, z: -46, radius: 6, color: '#f43f5e' },
  { id: 'loc_railway', label: 'Central Railway Junction', kind: 'railway_station', district: 'railway', x: -36, z: 72, radius: 7.5, color: '#ef4444' },
  { id: 'loc_airport', label: 'Bharat Intl. Airport', kind: 'airport_terminal', district: 'airport', x: 22, z: -129, radius: 8.5, color: '#38bdf8' },
  { id: 'loc_taxi', label: 'Kaali-Peeli Taxi Stand', kind: 'taxi_stand', district: 'downtown', x: -7, z: 8, radius: 5.5, color: '#facc15' },
  { id: 'loc_theater', label: 'Royal Grand Theater', kind: 'theater', district: 'downtown', x: -41, z: 54, radius: 8.5, color: '#ffd966' },
  { id: 'loc_neon_city', label: 'Neon City Boulevard', kind: 'neon_city', district: 'neon_city', x: -82, z: -55, radius: 7.5, color: '#66ccff' },
  { id: 'loc_cyber_plaza', label: 'Cyber Central Plaza', kind: 'cyber_plaza', district: 'cyber_city', x: -92, z: -218, radius: 8.5, color: '#38bdf8' },
  { id: 'loc_film_city', label: 'Bollywood Film City', kind: 'film_city', district: 'west_end', x: -216, z: 8, radius: 9, color: '#c084fc' },
  { id: 'loc_harbor_docks', label: 'Worli Harbor Docks', kind: 'harbor_docks', district: 'south_harbor', x: -130, z: 194, radius: 9.5, color: '#fb923c' },
  { id: 'loc_rugved_tower', label: 'Rugved City Tower', kind: 'rugved_tower', district: 'downtown', x: -38, z: -83, radius: 8.5, color: '#38bdf8' },
  { id: 'loc_gang_base', label: 'Rugved & Vinod Gang Base', kind: 'gang_base', district: 'downtown', x: 18, z: 58, radius: 9, color: '#22c55e' },
];

export const RAILWAY_STATIONS: { id: string; name: string; x: number; z: number; fare: number }[] = [
  { id: 'west_end_terminus', name: 'West End Film Terminus', x: -195, z: 74, fare: 140 },
  { id: 'konkan_halt', name: 'Konkan Village Halt', x: -95, z: 74, fare: 120 },
  { id: 'central_junction', name: 'Central Railway Junction', x: -36, z: 74, fare: 80 },
  { id: 'juhu_terminus', name: 'Juhu Coast Terminus', x: 56, z: 74, fare: 150 },
];

export const TAXI_DESTINATIONS: { id: string; label: string; x: number; z: number; fare: number }[] = [
  { id: 'rugved_tower', label: 'Rugved City Tower (TV & Poster)', x: -38, z: -78, fare: 170 },
  { id: 'gang_base', label: 'Rugved & Vinod Gang Base', x: 6, z: 58, fare: 150 },
  { id: 'airport', label: 'Bharat Intl. Airport', x: 22, z: -124, fare: 240 },
  { id: 'cyber_city', label: 'BKC Cyber City Plaza', x: -92, z: -218, fare: 340 },
  { id: 'film_city', label: 'Bollywood Film City', x: -216, z: 8, fare: 360 },
  { id: 'harbor', label: 'Worli Harbor Docks', x: -130, z: 185, fare: 320 },
  { id: 'railway', label: 'Central Railway Junction', x: -34, z: 70, fare: 160 },
  { id: 'beach', label: 'Juhu Palm Beach & Gateway', x: 72, z: 6, fare: 180 },
  { id: 'bank', label: 'Reserve Bank Plaza', x: 8, z: -22, fare: 120 },
  { id: 'mall', label: 'Grand Bazaar Mall', x: 24, z: 22, fare: 130 },
  { id: 'village', label: 'Konkan Desi Village', x: -84, z: 4, fare: 260 },
  { id: 'neon_city', label: 'Neon City Boulevard', x: -82, z: -55, fare: 210 },
  { id: 'penthouse', label: "Rugved's Penthouse", x: -12, z: 48, fare: 140 },
  { id: 'seavilla', label: "Vinod's Seaface Villa", x: 60, z: 64, fare: 200 },
];

export const DRIVING_CHECKPOINTS: [number, number][] = [
  [-46, 0],
  [-46, -34],
  [0, -34],
  [36, -34],
  [36, 0],
  [36, 36],
  [-2, 36],
  [-46, 24],
];

export const STREET_RACES: StreetRaceSpec[] = [
  {
    id: 'race_marine_sprint',
    title: 'Marine Drive Midnight Sprint',
    district: 'beach',
    districtLabel: 'Juhu Palm Beach & Gateway',
    hostName: 'Vikram "Nitro" Sawant',
    hostTitle: 'Coastal Street Race Boss',
    hostPos: [68, 4],
    checkpoints: [
      [70, -28],
      [44, -68],
      [0, -68],
      [-36, -68],
      [-36, -34],
      [0, -34],
      [38, -2],
      [68, 4],
    ],
    timeLimitSec: 82,
    rewards: [5500, 2600, 1200],
    accentColor: '#38bdf8',
    rivals: [
      {
        id: 'rival_rohan_v12',
        name: 'Rohan "V12"',
        vehicle: 'supercar',
        color: 0xe11d48,
        baseSpeed: 29.5,
        accentColor: '#fb7185',
      },
      {
        id: 'rival_zoya_apex',
        name: 'Zoya "Apex"',
        vehicle: 'bike',
        color: 0xa855f7,
        baseSpeed: 27.8,
        accentColor: '#c084fc',
      },
      {
        id: 'rival_kabir_turbo',
        name: 'Kabir "Turbo"',
        vehicle: 'muscle',
        color: 0xf59e0b,
        baseSpeed: 26.2,
        accentColor: '#fbbf24',
      },
    ],
  },
  {
    id: 'race_bkc_expressway',
    title: 'BKC Cyber Expressway GP',
    district: 'cyber_city',
    districtLabel: 'BKC Cyber City',
    hostName: 'Aryan "Cyber" Kulkarni',
    hostTitle: 'Expressway Underground Steward',
    hostPos: [-14, -182],
    checkpoints: [
      [-64, -182],
      [-180, -182],
      [-180, -254],
      [-64, -254],
      [0, -254],
      [66, -254],
      [66, -182],
      [0, -182],
    ],
    timeLimitSec: 94,
    rewards: [8000, 3800, 1800],
    accentColor: '#22d3ee',
    rivals: [
      {
        id: 'rival_dev_phantom',
        name: 'Dev "Phantom"',
        vehicle: 'supercar',
        color: 0x06b6d4,
        baseSpeed: 31.2,
        accentColor: '#22d3ee',
      },
      {
        id: 'rival_naina_drift',
        name: 'Naina "Drift"',
        vehicle: 'muscle',
        color: 0x10b981,
        baseSpeed: 29.4,
        accentColor: '#34d399',
      },
      {
        id: 'rival_rohan_gt',
        name: 'Rohan "V12"',
        vehicle: 'supercar',
        color: 0xf43f5e,
        baseSpeed: 27.9,
        accentColor: '#fb7185',
      },
    ],
  },
  {
    id: 'race_west_end_gp',
    title: 'West End Studio Circuit',
    district: 'west_end',
    districtLabel: 'West End & Film City',
    hostName: 'Tara "Apex" Deshmukh',
    hostTitle: 'West End Midnight Organizer',
    hostPos: [-184, 6],
    checkpoints: [
      [-184, -134],
      [-250, -134],
      [-250, 126],
      [-184, 126],
      [-184, 184],
      [-74, 184],
      [-74, 126],
      [-184, 6],
    ],
    timeLimitSec: 98,
    rewards: [9500, 4400, 2200],
    accentColor: '#c084fc',
    rivals: [
      {
        id: 'rival_sid_gt',
        name: 'Siddharth "GT"',
        vehicle: 'supercar',
        color: 0x8b5cf6,
        baseSpeed: 31.8,
        accentColor: '#a78bfa',
      },
      {
        id: 'rival_zoya_west',
        name: 'Zoya "Apex"',
        vehicle: 'bike',
        color: 0xec4899,
        baseSpeed: 30.1,
        accentColor: '#f472b6',
      },
      {
        id: 'rival_vikram_muscle',
        name: 'Vikram "Nitro"',
        vehicle: 'muscle',
        color: 0xf97316,
        baseSpeed: 28.4,
        accentColor: '#fb923c',
      },
    ],
  },
];

export const DAILY_MISSION_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DAILY_SWEEP_BONUS_CASH = 5000;
export const DAILY_SWEEP_BONUS_LOYALTY_XP = 150;

export interface DailyMissionTemplate {
  category: DailyMissionCategory;
  title: string;
  description: string;
  goal: number;
  rewardCash: number;
  rewardLoyaltyXp: number;
}

export const DAILY_MISSION_TEMPLATES: DailyMissionTemplate[] = [
  {
    category: 'hijack_luxury',
    title: 'Hijack a Luxury Car',
    description: 'Steal a Supercar or Muscle Car from Mumbai streets or traffic.',
    goal: 1,
    rewardCash: 4500,
    rewardLoyaltyXp: 65,
  },
  {
    category: 'escape_pursuit',
    title: 'Escape a 3-Star Pursuit',
    description: 'Reach 3+ Wanted Stars and evade Mumbai Police until heat clears.',
    goal: 1,
    rewardCash: 6500,
    rewardLoyaltyXp: 110,
  },
  {
    category: 'neutralize_rivals',
    title: 'Turf Takedown',
    description: 'Neutralize 4 rival gang enforcers across Mumbai territories.',
    goal: 4,
    rewardCash: 4000,
    rewardLoyaltyXp: 140,
  },
  {
    category: 'complete_race',
    title: 'Street Heat Podium',
    description: 'Finish a Mumbai Street Race in top 3.',
    goal: 1,
    rewardCash: 5000,
    rewardLoyaltyXp: 80,
  },
  {
    category: 'taxi_fares',
    title: 'Kaali-Peeli Hustle',
    description: 'Complete 2 metered Kaali-Peeli taxi passenger fares.',
    goal: 2,
    rewardCash: 3500,
    rewardLoyaltyXp: 55,
  },
  {
    category: 'meet_citizens',
    title: 'Street Network',
    description: 'Meet & greet 4 citizens around Mumbai neighborhoods.',
    goal: 4,
    rewardCash: 2500,
    rewardLoyaltyXp: 120,
  },
];

export function createDailyMissionsState(
  cycleNumber = 1,
  nowMs = Date.now(),
): DailyMissionsState {
  const poolLen = DAILY_MISSION_TEMPLATES.length;
  const startIdx = ((cycleNumber - 1) * 3) % poolLen;
  const picks: DailyMissionTemplate[] = [];
  for (let i = 0; i < 3; i++) {
    picks.push(DAILY_MISSION_TEMPLATES[(startIdx + i) % poolLen]);
  }
  const missions: DailyMissionItem[] = picks.map((tpl, idx) => ({
    id: `daily_${cycleNumber}_${idx}_${tpl.category}`,
    category: tpl.category,
    title: tpl.title,
    description: tpl.description,
    progress: 0,
    goal: tpl.goal,
    rewardCash: tpl.rewardCash,
    rewardLoyaltyXp: tpl.rewardLoyaltyXp,
    completed: false,
  }));

  return {
    cycleNumber,
    generatedAtMs: nowMs,
    expiresAtMs: nowMs + DAILY_MISSION_WINDOW_MS,
    missions,
    sweepBonusCash: DAILY_SWEEP_BONUS_CASH,
    sweepBonusLoyaltyXp: DAILY_SWEEP_BONUS_LOYALTY_XP,
    sweepBonusAwarded: false,
  };
}

export function formatRemaining24h(expiresAtMs: number, nowMs = Date.now()): string {
  const rem = Math.max(0, expiresAtMs - nowMs);
  const totalMins = Math.floor(rem / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export interface GangLoyaltyTier {
  level: number;
  title: string;
  minXp: number;
  maxHp: number;
  accuracyPct: number;
  spreadRadius: number;
  damage: number;
  fireCooldown: number;
}

export const GANG_LOYALTY_TIERS: GangLoyaltyTier[] = [
  {
    level: 1,
    title: 'Rookie',
    minXp: 0,
    maxHp: 120,
    accuracyPct: 62,
    spreadRadius: 1.45,
    damage: 24,
    fireCooldown: 0.92,
  },
  {
    level: 2,
    title: 'Enforcer',
    minXp: 100,
    maxHp: 155,
    accuracyPct: 74,
    spreadRadius: 1.0,
    damage: 28,
    fireCooldown: 0.82,
  },
  {
    level: 3,
    title: 'Veteran',
    minXp: 260,
    maxHp: 195,
    accuracyPct: 84,
    spreadRadius: 0.62,
    damage: 33,
    fireCooldown: 0.72,
  },
  {
    level: 4,
    title: 'Hitman',
    minXp: 500,
    maxHp: 240,
    accuracyPct: 92,
    spreadRadius: 0.3,
    damage: 38,
    fireCooldown: 0.62,
  },
  {
    level: 5,
    title: 'Legend',
    minXp: 840,
    maxHp: 300,
    accuracyPct: 98,
    spreadRadius: 0.08,
    damage: 44,
    fireCooldown: 0.54,
  },
];

export function getGangLoyaltyTier(xp: number): {
  tier: GangLoyaltyTier;
  nextTier: GangLoyaltyTier | null;
  progressPct: number;
} {
  let currentIdx = 0;
  for (let i = GANG_LOYALTY_TIERS.length - 1; i >= 0; i--) {
    if (xp >= GANG_LOYALTY_TIERS[i].minXp) {
      currentIdx = i;
      break;
    }
  }
  const tier = GANG_LOYALTY_TIERS[currentIdx];
  const nextTier =
    currentIdx + 1 < GANG_LOYALTY_TIERS.length ? GANG_LOYALTY_TIERS[currentIdx + 1] : null;
  if (!nextTier) {
    return { tier, nextTier: null, progressPct: 100 };
  }
  const span = Math.max(1, nextTier.minXp - tier.minXp);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round(((xp - tier.minXp) / span) * 100)),
  );
  return { tier, nextTier, progressPct };
}

export function createEmptyGangLoyalty(): GangLoyaltyHudState {
  const base = GANG_LOYALTY_TIERS[0];
  return {
    activeAllies: 0,
    avgLevel: 0,
    maxLevel: 0,
    rankTitle: base.title,
    progressPct: 0,
    avgAccuracyPct: base.accuracyPct,
    avgMaxHp: base.maxHp,
    totalSurvivalSec: 0,
    levelUpSeq: 0,
    roster: [],
  };
}

