export type Cost = Record<string, number>;

export interface BuildingDef {
  id: string;
  footprint: { w: number; h: number };
  cost: Cost;
  buildTime: number;
  maxHealth: number;
  label?: string;
  category?: string;
  description?: string;
  incomePerTick?: number;
  accentColor?: number;
}

export class BuildingRegistry {
  private defs = new Map<string, BuildingDef>();

  register(def: BuildingDef) {
    this.defs.set(def.id, def);
  }

  get(id: string): BuildingDef | undefined {
    return this.defs.get(id);
  }

  canAfford(id: string, resources: Cost): boolean {
    const def = this.get(id);
    if (!def) return false;
    return Object.entries(def.cost).every(([k, v]) => (resources[k] ?? 0) >= v);
  }

  getAll(): BuildingDef[] {
    return Array.from(this.defs.values());
  }
}

export const syndicateBuildingRegistry = new BuildingRegistry();

const DEFAULT_BUILDINGS: BuildingDef[] = [
  {
    id: 'chai_tapri_front',
    label: 'Syndicate Chai & Hawala Stall',
    category: 'Street Front',
    footprint: { w: 4, h: 4 },
    cost: { cash: 2500 },
    buildTime: 2.2,
    maxHealth: 280,
    incomePerTick: 120,
    accentColor: 0xf59e0b,
    description: 'Compact street kiosk front generating steady hawala cash and neighborhood cover.',
  },
  {
    id: 'watchtower_turret',
    label: 'Gang Lookout Watchtower',
    category: 'Defense',
    footprint: { w: 3.5, h: 3.5 },
    cost: { cash: 3800 },
    buildTime: 3.0,
    maxHealth: 440,
    incomePerTick: 85,
    accentColor: 0xef4444,
    description: 'Elevated steel sentry tower with searchlight beacon for street perimeter control.',
  },
  {
    id: 'safehouse_bunker',
    label: 'Juhu Concrete Safehouse',
    category: 'Base',
    footprint: { w: 6, h: 6 },
    cost: { cash: 4800 },
    buildTime: 3.5,
    maxHealth: 620,
    incomePerTick: 180,
    accentColor: 0x38bdf8,
    description: 'Reinforced syndicate bunker providing armored street cover and steady passive revenue.',
  },
  {
    id: 'smuggler_warehouse',
    label: 'Dockyard Smuggler Depot',
    category: 'Logistics',
    footprint: { w: 8, h: 6 },
    cost: { cash: 7500 },
    buildTime: 4.5,
    maxHealth: 800,
    incomePerTick: 310,
    accentColor: 0x10b981,
    description: 'Heavy shipping-grade depot storing contraband crates and high-yield syndicate cargo.',
  },
  {
    id: 'helipad_pad',
    label: 'Private Rooftop Helipad',
    category: 'Aviation',
    footprint: { w: 9, h: 9 },
    cost: { cash: 11000 },
    buildTime: 5.0,
    maxHealth: 950,
    incomePerTick: 450,
    accentColor: 0xa855f7,
    description: 'Illuminated concrete landing pad with perimeter beacons for high-tier syndicate operations.',
  },
];

for (const def of DEFAULT_BUILDINGS) {
  syndicateBuildingRegistry.register(def);
}
