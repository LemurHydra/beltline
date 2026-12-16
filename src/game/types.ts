import type { Dir, ItemType, MachineKind, ResearchId, UpgradeId } from './data';

export type MachineStatus = 'running' | 'starved' | 'blocked' | 'nofunds' | 'idle';

export interface Item {
  type: ItemType;
  qty: number;
  /** Unique package id, used to animate packages along belts. */
  uid: number;
}

export interface BeltTile {
  dir: Dir;
  item?: Item;
  /** Machine that feeds this belt tile. Set when a line is drawn from a machine. */
  fromMachineId?: string;
  /** Machine that takes goods from this belt tile. Set when a line is drawn onto a machine. */
  toMachineId?: string;
}

export type BeltMap = Record<string, BeltTile>;

export interface Machine {
  id: string;
  defId: string;
  x: number;
  y: number;
  /** Ticks completed in the current cycle. Zero means waiting to start a cycle. */
  progress: number;
  inputBuf: Partial<Record<ItemType, number>>;
  outQueue: Item[];
  status: MachineStatus;
  cycles: number;
  totalMade: number;
  totalSold: number;
  totalSpent: number;
  totalRp: number;
}

export interface GameState {
  version: number;
  money: number;
  rp: number;
  machines: Machine[];
  belts: BeltMap;
  unlocked: ResearchId[];
  upgrades: Record<UpgradeId, number>;
  zones: string[];
  nextId: number;
  tick: number;
  totalEarned: number;
  totalSpent: number;
  totalRp: number;
  rocketsShipped: number;
  speed: number;
  paused: boolean;
  tutorialSeen: boolean;
  emaNet: number;
  emaRp: number;
  /** Wall-clock milliseconds of the last simulated tick. */
  lastSeen: number;
}

export interface RouteCell {
  x: number;
  y: number;
  dir: Dir;
  fromMachineId?: string;
  toMachineId?: string;
}

export interface OfflineReport {
  seconds: number;
  capped: boolean;
  money: number;
  rp: number;
  ticks: number;
}

export type Tool = 'select' | 'belt' | 'build' | 'remove';

export type SideTab = 'floor' | 'upgrades' | 'research' | 'inspect';

export interface NextStep {
  title: string;
  text: string;
  cta?: SideTab | 'belt';
  ctaLabel?: string;
}

export type MachineKindMap = Record<MachineKind, true>;
