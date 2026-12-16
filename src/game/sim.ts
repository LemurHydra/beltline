import {
  GRID_H,
  GRID_W,
  MACHINES,
  MACHINE_LIST,
  OFFLINE_CAP_SECONDS,
  RESEARCH,
  RESEARCH_BY_ID,
  TICK_SECONDS,
  UPGRADES_BY_ID,
  UPGRADE_LIST,
  ZONES,
  ZONE_BY_ID,
  fmtMoney,
  fmtRp,
  getMachineDef,
  upgradeCost,
} from './data';
import { terrainAt, zoneAt } from './map';
import type { Dir, ItemType, MachineDef, ResearchId, UpgradeId } from './data';
import type { BeltMap, GameState, Item, Machine, NextStep, OfflineReport, RouteCell } from './types';

export const SAVE_KEY = 'beltline-save-v2';
export const SAVE_VERSION = 3;
const LEGACY_SAVE_VERSION = 2;
export const OUT_QUEUE_CAP = 12;
export const INPUT_CAP = 80;

const DIRS: Dir[] = ['up', 'right', 'down', 'left'];
const DELTA: Record<Dir, [number, number]> = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
};

export function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

export function parseKey(key: string): [number, number] {
  const comma = key.indexOf(',');
  return [Number(key.slice(0, comma)), Number(key.slice(comma + 1))];
}

export function stepXY(x: number, y: number, dir: Dir): [number, number] {
  const [dx, dy] = DELTA[dir];
  return [x + dx, y + dy];
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
}

/* --------------------------------- state --------------------------------- */

function freshMachine(defId: string, x: number, y: number, id: string): Machine {
  return {
    id,
    defId,
    x,
    y,
    progress: 0,
    inputBuf: {},
    outQueue: [],
    status: 'idle',
    cycles: 0,
    totalMade: 0,
    totalSold: 0,
    totalSpent: 0,
    totalRp: 0,
  };
}

/**
 * A new factory starts on room A0 with the small iron line from the original
 * Factory map already built: one 2x2 ore buyer, a 4x2 iron foundry, a 1x2 iron
 * seller, and the short belts between them.
 */
export function newGame(): GameState {
  const starter = [
    freshMachine('ore-buyer', 15, 18, 'm1'),
    freshMachine('iron-foundry', 19, 18, 'm2'),
    freshMachine('iron-seller', 25, 18, 'm3'),
  ];
  return {
    version: SAVE_VERSION,
    money: 2000,
    rp: 0,
    machines: starter,
    belts: {
      '17,18': { dir: 'right', fromMachineId: 'm1' },
      '18,18': { dir: 'right', toMachineId: 'm2' },
      '23,18': { dir: 'right', fromMachineId: 'm2' },
      '24,18': { dir: 'right', toMachineId: 'm3' },
    },
    unlocked: [],
    upgrades: { foundry: 0, market: 0, lab: 0 },
    zones: ['A0'],
    nextId: 4,
    tick: 0,
    totalEarned: 0,
    totalSpent: 0,
    totalRp: 0,
    rocketsShipped: 0,
    speed: 1,
    paused: false,
    tutorialSeen: false,
    emaNet: 0,
    emaRp: 0,
    lastSeen: Date.now(),
  };
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Load a save safely. Unknown or broken entries fall back to sane defaults. */
export function loadGame(): { state: GameState; offline: OfflineReport | null; hadSave: boolean } {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameState>;
      const saveVersion = parsed?.version;
      if (
        parsed &&
        (saveVersion === SAVE_VERSION || saveVersion === LEGACY_SAVE_VERSION) &&
        Array.isArray(parsed.machines) &&
        parsed.belts
      ) {
        const base = newGame();
        const s: GameState = {
          ...base,
          machines: [],
          belts: {},
          money: Math.max(0, num(parsed.money, base.money)),
          rp: Math.max(0, num(parsed.rp, 0)),
          tick: Math.max(0, num(parsed.tick, 0)),
          nextId: Math.max(1, num(parsed.nextId, 1)),
          totalEarned: Math.max(0, num(parsed.totalEarned, 0)),
          totalSpent: Math.max(0, num(parsed.totalSpent, 0)),
          totalRp: Math.max(0, num(parsed.totalRp, 0)),
          rocketsShipped: Math.max(0, num(parsed.rocketsShipped, 0)),
          speed: [1, 2, 3].includes(num(parsed.speed, 1)) ? num(parsed.speed, 1) : 1,
          paused: Boolean(parsed.paused),
          tutorialSeen: Boolean(parsed.tutorialSeen),
          emaNet: 0,
          emaRp: 0,
          lastSeen: Math.min(Date.now(), num(parsed.lastSeen, Date.now())),
        };

        s.zones = Array.isArray(parsed.zones)
          ? Array.from(new Set(['A0', ...parsed.zones.filter((z) => typeof z === 'string' && z !== 'A0' && ZONE_BY_ID[z])]))
          : ['A0'];

        s.unlocked = Array.isArray(parsed.unlocked)
          ? Array.from(
              new Set(
                parsed.unlocked.filter((r): r is ResearchId => typeof r === 'string' && r in RESEARCH_BY_ID),
              ),
            )
          : [];

        if (parsed.upgrades && typeof parsed.upgrades === 'object') {
          for (const def of UPGRADE_LIST) {
            const lvl = Math.round(num(parsed.upgrades[def.id], 0));
            s.upgrades[def.id] = Math.max(0, Math.min(def.max, lvl));
          }
        }

        const owned = new Set(s.zones);
        const occupied = new Set<string>();
        const seenIds = new Set<string>();
        const machines: Machine[] = [];
        for (const rawM of parsed.machines) {
          if (!rawM || typeof rawM !== 'object') continue;
          const def = MACHINES[rawM.defId];
          if (!def) continue;
          const x = Math.round(num(rawM.x, -1));
          const y = Math.round(num(rawM.y, -1));
          if (x < 0 || y < 0 || x + def.w > GRID_W || y + def.h > GRID_H) continue;
          const cells = footprintCells(x, y, def.w, def.h);
          const fits = cells.every(([cx, cy]) => {
            if (terrainAt(cx, cy) !== 'floor' || occupied.has(keyOf(cx, cy))) return false;
            const zone = zoneAt(cx, cy);
            return !!zone && owned.has(zone.id);
          });
          if (!fits) continue;
          const id = typeof rawM.id === 'string' && !seenIds.has(rawM.id) ? rawM.id : `m${s.nextId++}`;
          seenIds.add(id);
          const inputBuf: Partial<Record<ItemType, number>> = {};
          if (rawM.inputBuf && typeof rawM.inputBuf === 'object') {
            for (const [type, qty] of Object.entries(rawM.inputBuf)) {
              if (type in (def.inputs ?? {}) && typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
                inputBuf[type as ItemType] = Math.min(INPUT_CAP, qty);
              }
            }
          }
          for (const [cx, cy] of cells) occupied.add(keyOf(cx, cy));
          machines.push({
            id,
            defId: def.id,
            x,
            y,
            progress: Math.max(0, Math.min(def.cycle - 1, Math.floor(num(rawM.progress, 0)))),
            inputBuf,
            outQueue: [],
            status: 'idle',
            cycles: Math.max(0, num(rawM.cycles, 0)),
            totalMade: Math.max(0, num(rawM.totalMade, 0)),
            totalSold: Math.max(0, num(rawM.totalSold, 0)),
            totalSpent: Math.max(0, num(rawM.totalSpent, 0)),
            totalRp: Math.max(0, num(rawM.totalRp, 0)),
          });
        }
        s.machines = machines;

        const machineIds = new Set(machines.map((m) => m.id));
        const belts: BeltMap = {};
        for (const [key, rawB] of Object.entries(parsed.belts)) {
          if (!rawB || typeof rawB !== 'object') continue;
          const [x, y] = parseKey(key);
          if (!canUseBeltCell(s, x, y) || occupied.has(key)) continue;
          const dir = rawB.dir;
          if (dir !== 'up' && dir !== 'right' && dir !== 'down' && dir !== 'left') continue;
          const fromMachineId =
            saveVersion === SAVE_VERSION &&
            typeof rawB.fromMachineId === 'string' &&
            machineIds.has(rawB.fromMachineId)
              ? rawB.fromMachineId
              : undefined;
          const toMachineId =
            saveVersion === SAVE_VERSION &&
            typeof rawB.toMachineId === 'string' &&
            machineIds.has(rawB.toMachineId)
              ? rawB.toMachineId
              : undefined;
          // Packages in transit are not saved; belts refill on the next ticks.
          belts[key] = {
            dir,
            ...(fromMachineId ? { fromMachineId } : {}),
            ...(toMachineId ? { toMachineId } : {}),
          };
        }
        s.belts = belts;
        if (saveVersion === LEGACY_SAVE_VERSION) migrateLegacyLinks(s);

        // Make sure ids stay unique after loading.
        for (const m of s.machines) {
          const match = /^m(\d+)$/.exec(m.id);
          if (match) s.nextId = Math.max(s.nextId, Number(match[1]) + 1);
        }

        const offline = catchUp(s, Date.now());
        return { state: s, offline, hadSave: true };
      }
    }
  } catch {
    // A broken save should never stop the game from opening.
  }
  return { state: newGame(), offline: null, hadSave: false };
}

/** Old saves linked a belt to any nearby machine. Keep those links once, as explicit links. */
function migrateLegacyLinks(s: GameState): void {
  for (const m of s.machines) {
    for (const [fx, fy] of machineCells(m)) {
      for (const dir of DIRS) {
        const [dx, dy] = DELTA[dir];
        const nx = fx + dx;
        const ny = fy + dy;
        const belt = s.belts[keyOf(nx, ny)];
        if (!belt) continue;
        const [vx, vy] = DELTA[belt.dir];
        if (isInFootprint(m, nx + vx, ny + vy)) {
          if (!belt.toMachineId) belt.toMachineId = m.id;
        } else if (!belt.fromMachineId) {
          belt.fromMachineId = m.id;
        }
      }
    }
  }
}

export function saveGame(s: GameState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    s.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Storage may be full or blocked. The game still works for this session.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

/* --------------------------------- floor --------------------------------- */

export function isFloorOwned(s: GameState, x: number, y: number): boolean {
  const zone = zoneAt(x, y);
  return !!zone && s.zones.includes(zone.id);
}

/** True for room floor inside an owned room. Kept as a short name for callers. */
export function isCellOwned(s: GameState, x: number, y: number): boolean {
  return isFloorOwned(s, x, y);
}

/** Belts fit on owned room floor, and on grass yards and roads anywhere. */
export function canUseBeltCell(s: GameState, x: number, y: number): boolean {
  if (!inBounds(x, y)) return false;
  const t = terrainAt(x, y);
  if (t === 'wall') return false;
  if (t === 'floor') return isFloorOwned(s, x, y);
  return true;
}

export function footprintCells(x: number, y: number, w = 1, h = 1): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) cells.push([x + dx, y + dy]);
  }
  return cells;
}

export function machineCells(m: { defId: string; x: number; y: number }): Array<[number, number]> {
  const def = MACHINES[m.defId];
  return footprintCells(m.x, m.y, def?.w ?? 1, def?.h ?? 1);
}

export function isInFootprint(m: { defId: string; x: number; y: number }, x: number, y: number): boolean {
  const def = MACHINES[m.defId];
  const w = def?.w ?? 1;
  const h = def?.h ?? 1;
  return x >= m.x && x < m.x + w && y >= m.y && y < m.y + h;
}

export function machineAt(s: GameState, x: number, y: number): Machine | undefined {
  return s.machines.find((m) => isInFootprint(m, x, y));
}

export function buildOccupancy(machines: Machine[]): Map<string, Machine> {
  const map = new Map<string, Machine>();
  for (const m of machines) {
    for (const [x, y] of machineCells(m)) map.set(keyOf(x, y), m);
  }
  return map;
}

export function isDefUnlocked(s: GameState, defId: string): boolean {
  const def = getMachineDef(defId);
  return !def.requires || s.unlocked.includes(def.requires);
}

export interface PlaceCheck {
  ok: boolean;
  reason?: string;
}

export function canPlace(s: GameState, defId: string, x: number, y: number): PlaceCheck {
  const def = MACHINES[defId];
  if (!def) return { ok: false, reason: 'Unknown machine' };
  if (!isDefUnlocked(s, defId)) {
    const req = def.requires ? RESEARCH_BY_ID[def.requires] : undefined;
    return { ok: false, reason: `Research ${req?.name ?? 'the next tier'} first` };
  }
  if (x < 0 || y < 0 || x + def.w > GRID_W || y + def.h > GRID_H) return { ok: false, reason: 'Outside the floor plan' };
  const cells = footprintCells(x, y, def.w, def.h);
  for (const [cx, cy] of cells) {
    const t = terrainAt(cx, cy);
    if (t !== 'floor') {
      return { ok: false, reason: 'Machines need room floor. Yards and lanes are belts only.' };
    }
    const zone = zoneAt(cx, cy);
    if (!zone || !s.zones.includes(zone.id)) {
      return { ok: false, reason: `Buy room ${zone?.id ?? ''} before building here` };
    }
  }
  const occ = buildOccupancy(s.machines);
  for (const [cx, cy] of cells) {
    if (occ.has(keyOf(cx, cy))) return { ok: false, reason: 'Another machine is in the way' };
  }
  for (const [cx, cy] of cells) {
    if (s.belts[keyOf(cx, cy)]) return { ok: false, reason: 'A belt is in the way. Remove it first.' };
  }
  if (s.money + 1e-6 < def.price) return { ok: false, reason: `Need ${fmtMoney(def.price - s.money)} more` };
  return { ok: true };
}

export function placeMachine(s: GameState, defId: string, x: number, y: number): Machine | null {
  const check = canPlace(s, defId, x, y);
  if (!check.ok) return null;
  const def = getMachineDef(defId);
  s.money -= def.price;
  s.totalSpent += def.price;
  const m: Machine = {
    ...freshMachine(defId, x, y, `m${s.nextId++}`),
  };
  s.machines.push(m);
  return m;
}

export function machineRefund(defId: string): number {
  return Math.floor(getMachineDef(defId).price * 0.5);
}

export function sellMachine(s: GameState, id: string): { refund: number; machine: Machine } | null {
  const idx = s.machines.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  const [machine] = s.machines.splice(idx, 1);
  const refund = machineRefund(machine.defId);
  s.money += refund;
  return { refund, machine };
}

export function removeBelt(s: GameState, key: string): boolean {
  if (!s.belts[key]) return false;
  const next = { ...s.belts };
  delete next[key];
  s.belts = next;
  return true;
}

export function buyUpgrade(s: GameState, id: UpgradeId): boolean {
  const def = UPGRADES_BY_ID[id];
  if (!def) return false;
  const level = s.upgrades[id] ?? 0;
  if (level >= def.max) return false;
  const cost = upgradeCost(def, level);
  if (s.money + 1e-6 < cost) return false;
  s.money -= cost;
  s.totalSpent += cost;
  s.upgrades[id] = level + 1;
  return true;
}

export function buyResearch(s: GameState, id: ResearchId): { ok: boolean; reason?: string } {
  const node = RESEARCH_BY_ID[id];
  if (!node) return { ok: false, reason: 'Unknown research' };
  if (s.unlocked.includes(id)) return { ok: false, reason: 'Already researched' };
  const index = RESEARCH.findIndex((r) => r.id === id);
  if (index > 0 && !s.unlocked.includes(RESEARCH[index - 1].id)) {
    return { ok: false, reason: `Research ${RESEARCH[index - 1].name} first` };
  }
  if (s.rp + 1e-6 < node.cost) {
    return { ok: false, reason: `Need ${fmtRp(node.cost - s.rp)} more RP` };
  }
  s.rp -= node.cost;
  s.unlocked.push(id);
  return { ok: true };
}

export function buyZone(s: GameState, id: string): boolean {
  const zone = ZONE_BY_ID[id];
  if (!zone || zone.id === 'A0' || s.zones.includes(id)) return false;
  if (s.money + 1e-6 < zone.price) return false;
  s.money -= zone.price;
  s.totalSpent += zone.price;
  s.zones.push(id);
  return true;
}

/* -------------------------------- routing -------------------------------- */

const ROUTE_DIRS: Dir[] = ['up', 'right', 'down', 'left'];

/**
 * Find a belt route between two machines. The route may use room floor in
 * owned rooms, grass yards and roads. Walls, locked rooms and other machines
 * are blocked. Cheapest routes prefer fresh lanes over sharing an old belt.
 */
export function findRoute(s: GameState, sourceId: string, targetId: string): RouteCell[] | null {
  const src = s.machines.find((m) => m.id === sourceId);
  const tgt = s.machines.find((m) => m.id === targetId);
  if (!src || !tgt || src.id === tgt.id) return null;

  const occ = buildOccupancy(s.machines);
  const walkable = (x: number, y: number) => inBounds(x, y) && canUseBeltCell(s, x, y) && !occ.has(keyOf(x, y));

  const dirToTarget = (x: number, y: number): Dir | null => {
    for (const dir of ROUTE_DIRS) {
      const [nx, ny] = stepXY(x, y, dir);
      if (isInFootprint(tgt, nx, ny)) return dir;
    }
    return null;
  };

  const startCells: Array<[number, number]> = [];
  for (const [fx, fy] of machineCells(src)) {
    for (const dir of ROUTE_DIRS) {
      const [nx, ny] = stepXY(fx, fy, dir);
      if (!walkable(nx, ny)) continue;
      const existing = s.belts[keyOf(nx, ny)];
      if (existing) {
        // A belt pointing straight back into the source is not a usable exit.
        const [tx, ty] = stepXY(nx, ny, existing.dir);
        if (isInFootprint(src, tx, ty)) continue;
      }
      if (!startCells.some(([sx, sy]) => sx === nx && sy === ny)) startCells.push([nx, ny]);
    }
  }
  if (startCells.length === 0) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const open: string[] = [];

  for (const [x, y] of startCells) {
    const k = keyOf(x, y);
    const base = s.belts[k] ? 1.45 : 1;
    if (base < (dist.get(k) ?? Infinity)) {
      dist.set(k, base);
      prev.set(k, null);
      open.push(k);
    }
  }

  let guard = 0;
  while (open.length > 0 && guard++ < 20000) {
    let bestIndex = 0;
    let bestCost = dist.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const c = dist.get(open[i]) ?? Infinity;
      if (c < bestCost) {
        bestCost = c;
        bestIndex = i;
      }
    }
    const curKey = open.splice(bestIndex, 1)[0];
    const curCost = dist.get(curKey) ?? Infinity;
    const [cx, cy] = parseKey(curKey);

    const goalDir = dirToTarget(cx, cy);
    if (goalDir) {
      const chain: Array<[number, number]> = [];
      let walk: string | null = curKey;
      let back = 0;
      while (walk !== null && back++ < 6000) {
        chain.unshift(parseKey(walk));
        walk = prev.get(walk) ?? null;
      }
      const route: RouteCell[] = chain.map(([x, y]) => ({ x, y, dir: 'right' as Dir }));
      for (let i = 0; i < route.length - 1; i++) {
        route[i].dir = dirBetween(route[i], route[i + 1]);
      }
      route[route.length - 1].dir = goalDir;
      return route;
    }

    for (const dir of ROUTE_DIRS) {
      const [nx, ny] = stepXY(cx, cy, dir);
      if (!walkable(nx, ny)) continue;
      const nk = keyOf(nx, ny);
      const existing = s.belts[nk];
      // Empty tiles are cheapest, so a new drag usually lays a fresh lane.
      // Existing belts are reused only when they save enough distance.
      const stepCost = existing ? (existing.dir === dir ? 1.55 : 2.4) : 1;
      const nextCost = curCost + stepCost;
      if (nextCost + 1e-9 < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nextCost);
        prev.set(nk, curKey);
        if (!open.includes(nk)) open.push(nk);
      }
    }
  }

  return null;
}

function dirBetween(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  if (b.x > a.x) return 'right';
  if (b.x < a.x) return 'left';
  if (b.y > a.y) return 'down';
  return 'up';
}

export function applyRoute(s: GameState, route: RouteCell[]): boolean {
  if (!route.length) return false;
  const occ = buildOccupancy(s.machines);
  for (const cell of route) {
    if (!inBounds(cell.x, cell.y) || !canUseBeltCell(s, cell.x, cell.y)) return false;
    if (occ.has(keyOf(cell.x, cell.y))) return false;
  }
  const next: BeltMap = { ...s.belts };
  for (const cell of route) {
    const k = keyOf(cell.x, cell.y);
    const existing = next[k];
    const merged = existing ? { ...existing, dir: cell.dir } : { dir: cell.dir as Dir };
    if (cell.fromMachineId) merged.fromMachineId = cell.fromMachineId;
    if (cell.toMachineId) merged.toMachineId = cell.toMachineId;
    next[k] = merged;
  }
  s.belts = next;
  return true;
}

/* ------------------------------ simulation ------------------------------- */

export interface TickResult {
  moneyDelta: number;
  rpDelta: number;
}

function outgoingBeltCells(m: Machine, belts: BeltMap): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const [fx, fy] of machineCells(m)) {
    for (const dir of DIRS) {
      const [nx, ny] = stepXY(fx, fy, dir);
      if (!inBounds(nx, ny) || isInFootprint(m, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      const belt = belts[k];
      // Only a belt drawn from this machine takes its goods. Nearby belts stay separate.
      if (!belt || belt.fromMachineId !== m.id) continue;
      out.push(k);
    }
  }
  return out;
}

/**
 * Advance the factory by one tick. Machines run their cycles, then belt
 * packages move forward in lock-step, then new output sits on the first belt.
 */
export function step(s: GameState, offline = false): TickResult {
  s.tick += 1;
  const beforeMoney = s.money;
  const beforeRp = s.rp;

  const foundryMult = 1 + (s.upgrades.foundry ?? 0) * 0.1;
  const marketMult = 1 + (s.upgrades.market ?? 0) * 0.12;
  const labMult = 1 + (s.upgrades.lab ?? 0) * 0.25;

  /* 1. Machines: pay costs, take inputs, finish cycles, queue outputs. */
  for (const m of s.machines) {
    const def = MACHINES[m.defId];
    if (!def) continue;
    let ran = false;

    if (m.progress === 0) {
      let missing = false;
      if (def.inputs) {
        for (const [type, amount] of Object.entries(def.inputs)) {
          if ((m.inputBuf[type as ItemType] ?? 0) + 1e-9 < (amount ?? 0)) {
            missing = true;
            break;
          }
        }
      }
      if (missing) {
        m.status = 'starved';
        continue;
      }

      const packagesAdded = def.outputs ? Object.keys(def.outputs).length : 0;
      if (m.outQueue.length + packagesAdded > OUT_QUEUE_CAP) {
        m.status = 'blocked';
        continue;
      }

      const startCost = (def.buyCost ?? 0) + (def.upkeep ?? 0) * def.cycle;
      if (startCost > 0) {
        if (s.money + 1e-6 < startCost) {
          m.status = 'nofunds';
          continue;
        }
        s.money -= startCost;
        m.totalSpent += startCost;
        s.totalSpent += startCost;
      }

      if (def.inputs) {
        for (const [type, amount] of Object.entries(def.inputs)) {
          const k = type as ItemType;
          m.inputBuf[k] = Math.max(0, (m.inputBuf[k] ?? 0) - (amount ?? 0));
        }
      }
    }

    m.progress += 1;
    ran = true;

    if (m.progress >= def.cycle) {
      m.progress = 0;
      m.cycles += 1;

      if (def.rp) {
        const gain = def.rp * labMult;
        s.rp += gain;
        m.totalRp += gain;
        s.totalRp += gain;
      }

      if (def.outputs) {
        for (const [type, amount] of Object.entries(def.outputs)) {
          const qty = (amount ?? 0) * (def.kind === 'foundry' || def.kind === 'buyer' ? foundryMult : 1);
          m.outQueue.push({ type: type as ItemType, qty, uid: s.nextId++ });
          m.totalMade += qty;
        }
      }

      if (def.kind === 'seller' && def.sellPrice) {
        for (const [type, amount] of Object.entries(def.inputs ?? {})) {
          const gain = (amount ?? 0) * def.sellPrice * marketMult;
          s.money += gain;
          m.totalSold += gain;
          s.totalEarned += gain;
          if (type === 'rocket') s.rocketsShipped += amount ?? 0;
        }
      }
    }

    m.status = ran ? 'running' : 'idle';
  }

  /* 2. Belts: move packages in lock-step, resolve merges, deliver to machines. */
  const snap = s.belts;
  const nextBelts: BeltMap = {};
  for (const key of Object.keys(snap)) {
    const belt = snap[key];
    nextBelts[key] = {
      dir: belt.dir,
      ...(belt.fromMachineId ? { fromMachineId: belt.fromMachineId } : {}),
      ...(belt.toMachineId ? { toMachineId: belt.toMachineId } : {}),
    };
  }

  const occ = buildOccupancy(s.machines);
  const finalItem: Record<string, Item | undefined> = {};
  const done: Record<string, boolean> = {};
  const visiting: Record<string, boolean> = {};

  const deliverTo = (target: Machine, item: Item): boolean => {
    const def = MACHINES[target.defId];
    if (!def || !def.inputs || !(item.type in def.inputs)) return false;
    const cur = target.inputBuf[item.type] ?? 0;
    if (cur + item.qty > INPUT_CAP) return false;
    target.inputBuf[item.type] = cur + item.qty;
    return true;
  };

  const resolve = (key: string): void => {
    if (done[key]) return;
    const belt = snap[key];
    if (!belt || !belt.item) {
      done[key] = true;
      return;
    }
    if (visiting[key]) return;
    visiting[key] = true;

    const item = belt.item;
    const [x, y] = parseKey(key);
    const [nx, ny] = stepXY(x, y, belt.dir);
    const targetKey = keyOf(nx, ny);
    const targetBelt = snap[targetKey];
    const targetMachine = occ.get(targetKey);
    let placed = false;

    if (targetBelt) {
      if (visiting[targetKey]) {
        // A closed loop of belts: everything stays put.
        finalItem[key] = item;
        done[key] = true;
        visiting[key] = false;
        return;
      }
      resolve(targetKey);
      if (finalItem[targetKey] === undefined) {
        // The next cell is free at the end of this tick.
        finalItem[targetKey] = item;
        done[key] = true;
        placed = true;
      }
    } else if (targetMachine && belt.toMachineId === targetMachine.id && deliverTo(targetMachine, item)) {
      done[key] = true;
      placed = true;
    }

    if (!placed) finalItem[key] = item;
    visiting[key] = false;
  };

  for (const key of Object.keys(snap)) {
    if (snap[key].item) resolve(key);
  }
  for (const [key, item] of Object.entries(finalItem)) {
    if (item && nextBelts[key]) nextBelts[key].item = item;
  }

  /* 3. Machines push queued packages onto adjacent outgoing belts. */
  for (const m of s.machines) {
    if (m.outQueue.length === 0) continue;
    const candidates = outgoingBeltCells(m, nextBelts);
    for (const key of candidates) {
      if (m.outQueue.length === 0) break;
      const cell = nextBelts[key];
      if (cell && !cell.item) cell.item = m.outQueue.shift()!;
    }
  }

  s.belts = nextBelts;

  /* 4. Smooth the live readouts. Offline catch-up sets its own averages. */
  if (!offline) {
    const dt = TICK_SECONDS / Math.max(1, s.speed);
    const net = (s.money - beforeMoney) / dt;
    const rpRate = (s.rp - beforeRp) / dt;
    s.emaNet = s.emaNet * 0.9 + net * 0.1;
    s.emaRp = s.emaRp * 0.9 + rpRate * 0.1;
  }

  return { moneyDelta: s.money - beforeMoney, rpDelta: s.rp - beforeRp };
}

/** Fast-forward a saved factory after time away. Returns a report when time passed. */
export function catchUp(s: GameState, nowMs: number): OfflineReport | null {
  const elapsedMs = Math.max(0, nowMs - s.lastSeen);
  const elapsed = elapsedMs / 1000;
  const usable = Math.min(elapsed, OFFLINE_CAP_SECONDS);
  const ticks = Math.floor(usable / TICK_SECONDS);
  s.lastSeen = nowMs;
  if (ticks < 4) return null;

  const beforeMoney = s.money;
  const beforeRp = s.rp;
  for (let i = 0; i < ticks; i++) step(s, true);
  const span = ticks * TICK_SECONDS;
  s.emaNet = (s.money - beforeMoney) / span;
  s.emaRp = (s.rp - beforeRp) / span;

  return {
    seconds: elapsed,
    capped: elapsed > OFFLINE_CAP_SECONDS,
    money: s.money - beforeMoney,
    rp: s.rp - beforeRp,
    ticks,
  };
}

/* --------------------------------- hints --------------------------------- */

function countOf(s: GameState, defId: string): number {
  return s.machines.reduce((n, m) => (m.defId === defId ? n + 1 : n), 0);
}

/** True when belts already carry a path from one machine into another. */
function linkedByBelts(s: GameState, sourceId: string, targetId: string): boolean {
  const src = s.machines.find((m) => m.id === sourceId);
  const tgt = s.machines.find((m) => m.id === targetId);
  if (!src || !tgt) return false;
  const stack = outgoingBeltCells(src, s.belts);
  const seen = new Set<string>();
  while (stack.length > 0) {
    const k = stack.pop()!;
    if (seen.has(k)) continue;
    seen.add(k);
    const belt = s.belts[k];
    if (!belt) continue;
    const [x, y] = parseKey(k);
    const [nx, ny] = stepXY(x, y, belt.dir);
    if (isInFootprint(tgt, nx, ny)) return true;
    const nk = keyOf(nx, ny);
    if (s.belts[nk]) stack.push(nk);
  }
  return false;
}

export function getNextStep(s: GameState): NextStep {
  const has = (id: ResearchId) => s.unlocked.includes(id);

  const core: Array<[string, string, string]> = [
    ['ore-buyer', 'Add an ore buyer', 'Pick Ore buyer in Build. Its footprint is 2×2, and it brings iron ore to the foundry.'],
    ['iron-foundry', 'Add an iron foundry', 'Pick Iron foundry in Build. It takes 4×2 tiles and turns two ore into one iron bar.'],
    ['iron-seller', 'Add an iron seller', 'Pick Iron seller in Build. It is only 1×2 and turns iron bars into cash.'],
  ];

  for (const [defId, title, text] of core) {
    if (countOf(s, defId) === 0) return { title, text };
  }

  const buyerM = s.machines.find((m) => m.defId === 'ore-buyer');
  const foundryM = s.machines.find((m) => m.defId === 'iron-foundry');
  const sellerM = s.machines.find((m) => m.defId === 'iron-seller');
  const starterWired =
    !!buyerM &&
    !!foundryM &&
    !!sellerM &&
    linkedByBelts(s, buyerM.id, foundryM.id) &&
    linkedByBelts(s, foundryM.id, sellerM.id);

  if (s.totalEarned <= 0.01 && !starterWired) {
    if (Object.keys(s.belts).length === 0) {
      return {
        title: 'Lay your first belt',
        text: 'Drag from the ore buyer onto the iron foundry. A belt line appears between them.',
        cta: 'belt',
        ctaLabel: 'Use belt tool',
      };
    }
    return {
      title: 'Finish the line',
      text: 'Drag from the foundry onto the seller. Ore becomes iron, and iron becomes cash.',
      cta: 'belt',
      ctaLabel: 'Use belt tool',
    };
  }

  if (countOf(s, 'ore-buyer') < 4) {
    return {
      title: 'Feed the foundry',
      text: 'One ore buyer only fills a quarter of the foundry. Add three more 2×2 ore buyers, then drag a belt from each one to the foundry.',
    };
  }

  if (countOf(s, 'research-center') === 0) {
    return {
      title: 'Start researching',
      text: 'Add a Research center. It needs a 4×4 block of room floor and turns time into research points.',
    };
  }

  const buildHint = (_seller: string, line: string, goods: string): NextStep => ({
    title: `Build the ${line} line`,
    text: `Add the machines for ${goods}, then drag belts between them. Check each machine's recipe and size in Build.`,
  });

  if (!has('steel')) {
    return {
      title: 'Research Steel working',
      text: `Save up ${RESEARCH[0].cost} RP, then buy Steel working. It unlocks coal and the steel line.`,
      cta: 'research',
      ctaLabel: 'Open research',
    };
  }
  if (countOf(s, 'steel-seller') === 0) {
    return buildHint('steel-seller', 'steel', 'coal, steel and steel sellers');
  }

  if (!has('plastics')) {
    return {
      title: 'Research Plastics',
      text: 'Spend research points on Plastics to unlock oil, plastic makers and plastic sellers.',
      cta: 'research',
      ctaLabel: 'Open research',
    };
  }
  if (countOf(s, 'plastic-seller') === 0) {
    return buildHint('plastic-seller', 'plastics', 'oil, plastic and plastic sellers');
  }

  if (!has('electronics')) {
    return {
      title: 'Research Electronics',
      text: 'Unlock silicon and chips. Chips need silicon and plastic, so keep a plastic line running.',
      cta: 'research',
      ctaLabel: 'Open research',
    };
  }
  if (countOf(s, 'chip-seller') === 0) {
    return buildHint('chip-seller', 'electronics', 'silicon, chips and chip sellers');
  }

  if (!has('engines')) {
    return {
      title: 'Research Engines',
      text: 'Engines need aluminium, steel and chips. Unlock the tier when your lines can feed it.',
      cta: 'research',
      ctaLabel: 'Open research',
    };
  }
  if (countOf(s, 'engine-seller') === 0) {
    return buildHint('engine-seller', 'engines', 'aluminium, engines and engine sellers');
  }

  if (!has('rockets')) {
    return {
      title: 'Research the Rocket program',
      text: 'The last tier turns fuel, aluminium and engines into rockets. It pays very well.',
      cta: 'research',
      ctaLabel: 'Open research',
    };
  }
  if (countOf(s, 'rocket-seller') === 0) {
    return buildHint('rocket-seller', 'rocket', 'fuel, rocket assemblers and rocket sellers');
  }

  if (s.zones.length < ZONES.length) {
    return {
      title: 'Room to grow',
      text: 'Every product line is running. Open more rooms on the map and use their odd corners for extra lines.',
      cta: 'floor',
      ctaLabel: 'See the floor',
    };
  }

  return {
    title: 'All six lines unlocked',
    text: 'Every room is open. Rearrange your lines for a tighter fit, or push Foundry output and Market price to the top.',
    cta: 'upgrades',
    ctaLabel: 'Open upgrades',
  };
}

export function availableResearch(s: GameState): ResearchId | null {
  for (let i = 0; i < RESEARCH.length; i++) {
    const node = RESEARCH[i];
    if (s.unlocked.includes(node.id)) continue;
    if (i > 0 && !s.unlocked.includes(RESEARCH[i - 1].id)) return null;
    return s.rp + 1e-6 >= node.cost ? node.id : null;
  }
  return null;
}

export function upgradeReady(s: GameState): boolean {
  for (const def of UPGRADE_LIST) {
    const lvl = s.upgrades[def.id] ?? 0;
    if (lvl < def.max && s.money + 1e-6 >= upgradeCost(def, lvl)) return true;
  }
  return false;
}

/** Reset transient state that should not survive a reload. */
export function sanitizeAfterLoad(s: GameState): void {
  s.emaNet = 0;
  s.emaRp = 0;
  for (const m of s.machines) {
    m.status = 'idle';
    m.outQueue = [];
  }
}

// Keep the list imported for tools/tests that inspect all definitions.
export const ALL_MACHINE_IDS = MACHINE_LIST.map((m) => m.id);

export type { MachineDef };
