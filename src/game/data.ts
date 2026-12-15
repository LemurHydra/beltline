/* Game content: goods, machines, research, upgrades and floor bays. */

export type ItemType =
  | 'ore'
  | 'coal'
  | 'oil'
  | 'silicon'
  | 'aluminium'
  | 'fuel'
  | 'iron'
  | 'steel'
  | 'plastic'
  | 'chip'
  | 'engine'
  | 'rocket';

export type TierId = 'iron' | 'steel' | 'plastics' | 'electronics' | 'engines' | 'rockets';
export type ResearchId = 'steel' | 'plastics' | 'electronics' | 'engines' | 'rockets';
export type UpgradeId = 'foundry' | 'market' | 'lab';
export type MachineKind = 'buyer' | 'foundry' | 'seller' | 'research';
export type Dir = 'up' | 'right' | 'down' | 'left';

export interface ItemInfo {
  name: string;
  short: string;
  color: string;
  glow: string;
}

export const ITEMS: Record<ItemType, ItemInfo> = {
  ore: { name: 'Iron ore', short: 'ore', color: '#C98555', glow: '#F0B48A' },
  coal: { name: 'Coal', short: 'coal', color: '#4F6570', glow: '#8FA6B0' },
  oil: { name: 'Oil', short: 'oil', color: '#2F9AA3', glow: '#8FE0E4' },
  silicon: { name: 'Silicon', short: 'silicon', color: '#7CA6C4', glow: '#C6E0F2' },
  aluminium: { name: 'Aluminium', short: 'aluminium', color: '#C6D0D4', glow: '#EEF3F5' },
  fuel: { name: 'Rocket fuel', short: 'fuel', color: '#F26A2E', glow: '#FFB389' },
  iron: { name: 'Iron', short: 'iron', color: '#9FB4BC', glow: '#D7E4E8' },
  steel: { name: 'Steel', short: 'steel', color: '#6E9DBE', glow: '#C2E4F5' },
  plastic: { name: 'Plastic', short: 'plastic', color: '#46B39C', glow: '#A5EADB' },
  chip: { name: 'Microchip', short: 'chip', color: '#2E7A70', glow: '#8FE0D1' },
  engine: { name: 'Engine', short: 'engine', color: '#F2A43A', glow: '#FFD28A' },
  rocket: { name: 'Rocket', short: 'rocket', color: '#E4572E', glow: '#FFB08F' },
};

export interface MachineDef {
  id: string;
  name: string;
  plate: string;
  kind: MachineKind;
  tier: TierId;
  price: number;
  /** Footprint in tiles, taken from the matching machine in the original game. */
  w: number;
  h: number;
  cycle: number;
  inputs?: Partial<Record<ItemType, number>>;
  outputs?: Partial<Record<ItemType, number>>;
  /** Cash paid to the supplier each cycle (buyers). */
  buyCost?: number;
  /** Cash paid per tick while the machine runs (research centers). */
  upkeep?: number;
  sellPrice?: number;
  rp?: number;
  requires?: ResearchId;
  desc: string;
}

export const MACHINE_LIST: MachineDef[] = [
  {
    id: 'ore-buyer',
    name: 'Ore buyer',
    plate: 'ORE',
    kind: 'buyer',
    tier: 'iron',
    price: 60,
    w: 2,
    h: 2,
    cycle: 2,
    outputs: { ore: 1 },
    desc: 'A steel hopper that takes in iron ore. It makes one package every two ticks.',
  },
  {
    id: 'iron-foundry',
    name: 'Iron foundry',
    plate: 'SMELT',
    kind: 'foundry',
    tier: 'iron',
    price: 180,
    w: 4,
    h: 2,
    cycle: 1,
    inputs: { ore: 2 },
    outputs: { iron: 1 },
    desc: 'Melts iron ore into iron bars. It eats two ore and makes one iron every tick.',
  },
  {
    id: 'iron-seller',
    name: 'Iron seller',
    plate: 'IRON',
    kind: 'seller',
    tier: 'iron',
    price: 120,
    w: 1,
    h: 2,
    cycle: 1,
    inputs: { iron: 1 },
    sellPrice: 20,
    desc: 'Sells iron bars at the market gate. Each tick it turns one iron into cash.',
  },
  {
    id: 'research-center',
    name: 'Research center',
    plate: 'LAB',
    kind: 'research',
    tier: 'iron',
    price: 500,
    w: 4,
    h: 4,
    cycle: 2,
    rp: 1,
    upkeep: 8,
    desc: 'Turns quiet thinking into research points. It makes 1 RP every two ticks and costs $16 per cycle to run.',
  },
  {
    id: 'coal-buyer',
    name: 'Coal buyer',
    plate: 'COAL',
    kind: 'buyer',
    tier: 'steel',
    price: 700,
    w: 2,
    h: 1,
    cycle: 2,
    outputs: { coal: 2 },
    buyCost: 16,
    requires: 'steel',
    desc: 'Brings in two lumps of coal every two ticks for $16. That is one coal per tick.',
  },
  {
    id: 'steel-foundry',
    name: 'Steel foundry',
    plate: 'ALLOY',
    kind: 'foundry',
    tier: 'steel',
    price: 3200,
    w: 3,
    h: 3,
    cycle: 1,
    inputs: { iron: 2, coal: 2 },
    outputs: { steel: 1 },
    requires: 'steel',
    desc: 'Blends iron and coal into steel. It needs two iron and two coal for each steel.',
  },
  {
    id: 'steel-seller',
    name: 'Steel seller',
    plate: 'STEEL',
    kind: 'seller',
    tier: 'steel',
    price: 1400,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { steel: 1 },
    sellPrice: 190,
    requires: 'steel',
    desc: 'Sells steel beams. Each tick it turns one steel into $190.',
  },
  {
    id: 'oil-buyer',
    name: 'Oil buyer',
    plate: 'OIL',
    kind: 'buyer',
    tier: 'plastics',
    price: 14000,
    w: 1,
    h: 3,
    cycle: 2,
    outputs: { oil: 2 },
    buyCost: 180,
    requires: 'plastics',
    desc: 'Pumps two barrels of oil every two ticks for $180. Oil feeds the plastic maker.',
  },
  {
    id: 'plastic-maker',
    name: 'Plastic maker',
    plate: 'MOULD',
    kind: 'foundry',
    tier: 'plastics',
    price: 46000,
    w: 2,
    h: 3,
    cycle: 1,
    inputs: { oil: 2, coal: 1 },
    outputs: { plastic: 1 },
    requires: 'plastics',
    desc: 'Moulds plastic pellets from oil and coal. It needs two oil and one coal for each plastic.',
  },
  {
    id: 'plastic-seller',
    name: 'Plastic seller',
    plate: 'PLASTIC',
    kind: 'seller',
    tier: 'plastics',
    price: 28000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { plastic: 1 },
    sellPrice: 700,
    requires: 'plastics',
    desc: 'Sells plastic pellets. Each tick it turns one plastic into $700.',
  },
  {
    id: 'silicon-buyer',
    name: 'Silicon buyer',
    plate: 'SILICON',
    kind: 'buyer',
    tier: 'electronics',
    price: 120000,
    w: 1,
    h: 2,
    cycle: 2,
    outputs: { silicon: 2 },
    buyCost: 1200,
    requires: 'electronics',
    desc: 'Delivers purified silicon every two ticks for $1,200. Chips start here.',
  },
  {
    id: 'chip-maker',
    name: 'Chip maker',
    plate: 'WAFER',
    kind: 'foundry',
    tier: 'electronics',
    price: 380000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { silicon: 1, plastic: 1 },
    outputs: { chip: 1 },
    requires: 'electronics',
    desc: 'Etches a microchip from one silicon and one plastic each tick.',
  },
  {
    id: 'chip-seller',
    name: 'Chip seller',
    plate: 'CHIPS',
    kind: 'seller',
    tier: 'electronics',
    price: 150000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { chip: 1 },
    sellPrice: 4200,
    requires: 'electronics',
    desc: 'Sells microchips to eager buyers. Each tick it turns one chip into $4,200.',
  },
  {
    id: 'aluminium-buyer',
    name: 'Aluminium buyer',
    plate: 'ALUM',
    kind: 'buyer',
    tier: 'engines',
    price: 1600000,
    w: 2,
    h: 2,
    cycle: 2,
    outputs: { aluminium: 2 },
    buyCost: 12000,
    requires: 'engines',
    desc: 'Stacks two aluminium ingots every two ticks for $12,000. Engines need light, strong metal.',
  },
  {
    id: 'engine-maker',
    name: 'Engine maker',
    plate: 'ENGINE',
    kind: 'foundry',
    tier: 'engines',
    price: 4500000,
    w: 4,
    h: 3,
    cycle: 1,
    inputs: { aluminium: 2, steel: 2, chip: 1 },
    outputs: { engine: 1 },
    requires: 'engines',
    desc: 'Builds an engine from two aluminium, two steel and one chip every tick.',
  },
  {
    id: 'engine-seller',
    name: 'Engine seller',
    plate: 'ENGINES',
    kind: 'seller',
    tier: 'engines',
    price: 1800000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { engine: 1 },
    sellPrice: 95000,
    requires: 'engines',
    desc: 'Sells engines to heavy industry. Each tick it turns one engine into $95,000.',
  },
  {
    id: 'fuel-buyer',
    name: 'Fuel buyer',
    plate: 'FUEL',
    kind: 'buyer',
    tier: 'rockets',
    price: 12000000,
    w: 2,
    h: 1,
    cycle: 2,
    outputs: { fuel: 2 },
    buyCost: 90000,
    requires: 'rockets',
    desc: 'Fills two rocket fuel canisters every two ticks for $90,000.',
  },
  {
    id: 'rocket-assembler',
    name: 'Rocket assembler',
    plate: 'ROCKET',
    kind: 'foundry',
    tier: 'rockets',
    price: 36000000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { fuel: 2, aluminium: 2, engine: 1 },
    outputs: { rocket: 1 },
    requires: 'rockets',
    desc: 'Assembles a rocket from two fuel, two aluminium and one engine every tick.',
  },
  {
    id: 'rocket-seller',
    name: 'Rocket seller',
    plate: 'ROCKETS',
    kind: 'seller',
    tier: 'rockets',
    price: 16000000,
    w: 2,
    h: 2,
    cycle: 1,
    inputs: { rocket: 1 },
    sellPrice: 620000,
    requires: 'rockets',
    desc: 'Launches rockets to orbit and invoices the sky. Each rocket pays $620,000.',
  },
];

export const MACHINES: Record<string, MachineDef> = Object.fromEntries(
  MACHINE_LIST.map((m) => [m.id, m]),
);

export function getMachineDef(id: string): MachineDef {
  const def = MACHINES[id];
  if (!def) throw new Error(`Unknown machine: ${id}`);
  return def;
}

export interface TierInfo {
  id: TierId;
  name: string;
  blurb: string;
  research: ResearchId | null;
  accent: string;
}

export const TIERS: TierInfo[] = [
  {
    id: 'iron',
    name: 'Iron line',
    blurb: 'Ore becomes iron, iron becomes cash.',
    research: null,
    accent: '#8FA9B5',
  },
  {
    id: 'steel',
    name: 'Steel line',
    blurb: 'Feed the furnace iron and coal.',
    research: 'steel',
    accent: '#6E9DBE',
  },
  {
    id: 'plastics',
    name: 'Plastics line',
    blurb: 'Oil and coal make pellets.',
    research: 'plastics',
    accent: '#6CC5B0',
  },
  {
    id: 'electronics',
    name: 'Electronics line',
    blurb: 'Silicon and plastic make chips.',
    research: 'electronics',
    accent: '#9A8FD0',
  },
  {
    id: 'engines',
    name: 'Engines line',
    blurb: 'Metal, chips and steel make power.',
    research: 'engines',
    accent: '#F2A43A',
  },
  {
    id: 'rockets',
    name: 'Rocket line',
    blurb: 'The whole floor, aimed upward.',
    research: 'rockets',
    accent: '#F26A2E',
  },
];

export interface ResearchNode {
  id: ResearchId;
  name: string;
  cost: number;
  blurb: string;
  tier: TierId;
}

export const RESEARCH: ResearchNode[] = [
  {
    id: 'steel',
    name: 'Steel working',
    cost: 50,
    tier: 'steel',
    blurb: 'Unlocks the coal buyer, steel foundry and steel seller.',
  },
  {
    id: 'plastics',
    name: 'Plastics',
    cost: 250,
    tier: 'plastics',
    blurb: 'Unlocks the oil buyer, plastic maker and plastic seller.',
  },
  {
    id: 'electronics',
    name: 'Electronics',
    cost: 900,
    tier: 'electronics',
    blurb: 'Unlocks the silicon buyer, chip maker and chip seller.',
  },
  {
    id: 'engines',
    name: 'Engines',
    cost: 3000,
    tier: 'engines',
    blurb: 'Unlocks the aluminium buyer, engine maker and engine seller.',
  },
  {
    id: 'rockets',
    name: 'Rocket program',
    cost: 9000,
    tier: 'rockets',
    blurb: 'Unlocks the fuel buyer, rocket assembler and rocket seller.',
  },
];

export const RESEARCH_BY_ID: Record<string, ResearchNode> = Object.fromEntries(
  RESEARCH.map((r) => [r.id, r]),
);

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  short: string;
  blurb: string;
  effect: string;
  base: number;
  growth: number;
  max: number;
  step: number;
}

export const UPGRADE_LIST: UpgradeDef[] = [
  {
    id: 'foundry',
    name: 'Foundry output',
    short: 'Output',
    blurb: 'Buyers and foundries make more goods from every cycle. Inputs stay the same.',
    effect: '+10% output per level',
    base: 600,
    growth: 2.5,
    max: 8,
    step: 0.1,
  },
  {
    id: 'market',
    name: 'Market price',
    short: 'Market',
    blurb: 'Every seller gets a better price for each unit it sells.',
    effect: '+12% cash per level',
    base: 900,
    growth: 2.7,
    max: 8,
    step: 0.12,
  },
  {
    id: 'lab',
    name: 'Lab efficiency',
    short: 'Research',
    blurb: 'Every research center makes more research points from the same cycle.',
    effect: '+25% RP per level',
    base: 1200,
    growth: 2.7,
    max: 6,
    step: 0.25,
  },
];

export const UPGRADES_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(
  UPGRADE_LIST.map((u) => [u.id, u]),
);

export function upgradeCost(def: UpgradeDef, level: number): number {
  return Math.round(def.base * Math.pow(def.growth, level));
}

export const TICK_SECONDS = 0.6;
export const OFFLINE_CAP_SECONDS = 4 * 60 * 60;

/* The factory map lives in ./map.ts so the original room layout stays separate. */
export { CELL, GRID_H, GRID_W, ZONES, ZONE_BY_ID } from './map';
export type { ZoneDef } from './map';

/** Footprint label such as "4×2". */
export function machineSize(def: MachineDef): string {
  return `${def.w}×${def.h}`;
}

export function tierForMachine(def: MachineDef): TierInfo {
  return TIERS.find((t) => t.id === def.tier) ?? TIERS[0];
}

/** Short recipe line shown in the build panel. */
export function recipeLine(def: MachineDef): string {
  if (def.kind === 'research') {
    return `+${def.rp ?? 1} RP / ${def.cycle} ticks`;
  }
  if (def.kind === 'buyer') {
    const out = Object.entries(def.outputs ?? {})
      .map(([type, amt]) => `${amt} ${ITEMS[type as ItemType].short}`)
      .join(' + ');
    return `${out} / ${def.cycle} ticks`;
  }
  const ins = Object.entries(def.inputs ?? {})
    .map(([type, amt]) => `${amt} ${ITEMS[type as ItemType].short}`)
    .join(' + ');
  if (def.kind === 'seller') {
    return `${ins} → ${fmtMoney(def.sellPrice ?? 0)} / tick`;
  }
  const outs = Object.entries(def.outputs ?? {})
    .map(([type, amt]) => `${amt} ${ITEMS[type as ItemType].short}`)
    .join(' + ');
  return `${ins} → ${outs} / ${def.cycle === 1 ? 'tick' : `${def.cycle} ticks`}`;
}

/** Longer recipe description for the inspector. */
export function recipeSentence(def: MachineDef): string {
  const ins = Object.entries(def.inputs ?? {});
  const outs = Object.entries(def.outputs ?? {});
  if (def.kind === 'research') {
    return `Uses no goods. Makes ${def.rp ?? 1} research point${(def.rp ?? 1) === 1 ? '' : 's'} every ${def.cycle} ticks.`;
  }
  if (def.kind === 'buyer') {
    return `No inputs. Makes ${outs.map(([t, a]) => `${a} ${ITEMS[t as ItemType].short}`).join(' and ')} every ${def.cycle} ticks.`;
  }
  if (def.kind === 'seller') {
    return `Takes ${ins.map(([t, a]) => `${a} ${ITEMS[t as ItemType].short}`).join(' and ')} each cycle and pays ${fmtMoney(def.sellPrice ?? 0)} per unit.`;
  }
  return `Takes ${ins.map(([t, a]) => `${a} ${ITEMS[t as ItemType].short}`).join(' + ')} and makes ${outs.map(([t, a]) => `${a} ${ITEMS[t as ItemType].short}`).join(' + ')}${def.cycle > 1 ? ` every ${def.cycle} ticks` : ' every tick'}.`;
}

/* ------------------------------- formatting ------------------------------- */

function trimZero(text: string): string {
  return text.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
}

function compactNumber(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e5) {
    const units: Array<[number, string]> = [
      [1e12, 'T'],
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'K'],
    ];
    for (const [value, suffix] of units) {
      if (a >= value) {
        const x = a / value;
        return `${x >= 100 ? Math.round(x).toString() : x >= 10 ? trimZero(x.toFixed(1)) : trimZero(x.toFixed(2))}${suffix}`;
      }
    }
  }
  return Math.round(a).toLocaleString('en-US');
}

export function fmtMoney(n: number): string {
  const sign = n < -0.5 ? '-' : '';
  return `${sign}$${compactNumber(n)}`;
}

export function fmtSignedMoney(n: number, digits = 0): string {
  const sign = n < 0 ? '-' : '+';
  const a = Math.abs(n);
  if (a < 100000) {
    const fixed = digits > 0 ? trimZero(a.toFixed(digits)) : Math.round(a).toLocaleString('en-US');
    return `${sign}$${fixed}`;
  }
  return `${sign}$${compactNumber(a)}`;
}

export function fmtMoneyRate(n: number): string {
  const rounded = Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  const sign = rounded < 0 ? '-' : '+';
  if (Math.abs(rounded) < 100000) {
    const fixed = Number.isInteger(rounded) ? Math.round(Math.abs(rounded)).toLocaleString('en-US') : trimZero(Math.abs(rounded).toFixed(1));
    return `${sign}$${fixed}/s`;
  }
  return `${sign}$${compactNumber(rounded)}/s`;
}

export function fmtRp(n: number): string {
  return Math.floor(n + 1e-6).toLocaleString('en-US');
}

export function fmtRpRate(n: number): string {
  const rounded = Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  const sign = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  return `${sign}${Number.isInteger(abs) ? abs : trimZero(abs.toFixed(1))}/s`;
}

export function fmtDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function fmtQty(n: number): string {
  return Number.isInteger(n) ? String(n) : trimZero(n.toFixed(1));
}
