/*
 * The floor plan follows the original Factory Idle "Factory" map:
 * 68 x 38 tiles, ten rooms A0-A9, with walls, pillars, grass yards and roads.
 * Terrain codes: ' ' = room floor, 'G' = grass yard, '.' = road, 'X' = wall.
 *
 * Rules in Beltline:
 *  - Room floor carries machines and belts. A locked room cannot be used.
 *  - Grass yards and roads carry belts only, and are always open.
 *  - Walls block everything.
 */

export const GRID_W = 68;
export const GRID_H = 38;
export const CELL = 64;
export const WORLD_W = GRID_W * CELL;
export const WORLD_H = GRID_H * CELL;

const MAP_ROWS = [
  'XXXXXXXXXXXX.GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.GGGGGGGGGG.GGGGGGGGGG',
  'X          X.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXG.GXXXXXXXXX.XXXXXXXXXG',
  'X          X.X        X         X           XG.GX        .        XG',
  'X           .         X         X            G.G         .        XG',
  'X           .         X                      G.G       XX.XX      XG',
  'X          X.X        X                     XG.GX      XG.GX      XG',
  'X          X.X        X                     XG.GXXX XXXXG.GX      XG',
  'X          X.X      X XX X                  XG.GX      XXXXX      XG',
  'X           .       X    X      X           XG.GX                 XG',
  'XXXX    XXXX.X      X    X      X           XG.GX                 XG',
  '.............X      X    X      XXXXXXXXXXXXXG.GXXXXXXXXXX  XXX  XXG',
  'XXXX    XXXX.X      X    X      X...................................',
  'X          X.X      X    X      X.GGGGGGXXXXXXXXXXXXXXX.XX  XXX  XXX',
  'X          X.X                  X.GGGGGGX              .           X',
  'X          X.XXX   XXXXXXXXX   XX.GGGGGGX             X.X          X',
  'X          X......................GGGGGGXX           XX.XX         X',
  'X          X.XXX   XXXXXXXXX   XX.GGGGGGGX           XG.GX         X',
  'X     X    X.X                  X.GGGGGGXX           XX.XX         X',
  'X     X    X.X                  X.GGGGGGX              .           X',
  'X     X    X.X            X     X.GGGGGGX             X.X          X',
  'X     XXXXXX.X            X     X.GGGGGGXX           XX.XX         X',
  'X         XG.X            X     X.GGGGGGGX           XG.GX         X',
  'XX         G.             X     X.GGGGGGXX           XX.XX         X',
  'GX         G.             X     X.GGGGGGX              .           X',
  'GX         G.             X     X.XXXGXXX             X.X          X',
  'GX         G.             X     X.X XXX              XX.XX         X',
  'GX        XG.X                   .                   XG.GX         X',
  'GXXXX  XXXXG.X                   .                   XX.XX         X',
  'GGGGGGGGGGGG.XXXXXXXX   XXX   XXX.X                    .           X',
  '...................GGGGGGGGGGGGGG.X                    .           X',
  'GGGGX  XXXXG.XXXXX................X                    .           X',
  'GXXXX     XX.X   XXXX   XXX   XXX.X                    .           X',
  'GX          .       X           X.X                  XX.X          X',
  'GX          .                    .                   X..X          X',
  'GX          .                    .      XXXXXXXX     X.XX          X',
  'GX        XX.X      X            .      XGGGGGGX     X.X           X',
  'GXXXXXXXXXXG.X      X           X.XXXXXXXGGGGGGXXXXXXX.X           X',
  'GGGGGGGGGGGG.XXXXXXXXXXXXXXXXXXXX.GGGGGGGGGGGGGGGGGGGG.XXXXXXXXXXXXX',
];

export type Terrain = 'floor' | 'yard' | 'lane' | 'wall';

export interface Rect {
  x: number;
  y: number;
  x2: number;
  y2: number;
}

export interface ZoneDef {
  id: string;
  name: string;
  price: number;
  note: string;
  /** Rectangles of the original room, including its in-room yard and lane tiles. */
  rects: Rect[];
  /** Bounding box of the room floor and its centre, in tiles. */
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** Number of room-floor tiles that accept machines. */
  floorTiles: number;
}

interface PaidZoneSpec {
  id: string;
  name: string;
  price: number;
  rects: Array<[number, number, number, number]>;
  note: string;
}

/**
 * Rooms A1-A9 use the exact footprints and floor counts of the original map.
 * Prices for A1-A3 match the original. The later rooms are cheaper than the
 * original so they fit Beltline's smaller, faster economy.
 */
const PAID_SPECS: PaidZoneSpec[] = [
  {
    id: 'A1',
    name: 'Tool room',
    price: 700,
    rects: [[0, 30, 11, 37]],
    note: 'A small south-west room. Cheap and handy for a lab or a few buyers.',
  },
  {
    id: 'A2',
    name: 'Drafting room',
    price: 1200,
    rects: [[0, 0, 11, 9]],
    note: 'A tidy north-west room with a wide floor and one narrow door.',
  },
  {
    id: 'A3',
    name: 'South workshop',
    price: 12000,
    rects: [
      [13, 31, 32, 37],
      [13, 30, 17, 30],
    ],
    note: 'A long strip along the south wall. Good for one straight line.',
  },
  {
    id: 'A4',
    name: 'West hall',
    price: 60000,
    rects: [[0, 11, 11, 27]],
    note: 'A tall west hall with a pillar to build around.',
  },
  {
    id: 'A5',
    name: 'Great hall',
    price: 180000,
    rects: [[13, 1, 32, 14]],
    note: 'A wide room north of the main floor. One pillar splits the space.',
  },
  {
    id: 'A6',
    name: 'Switch room',
    price: 350000,
    rects: [[33, 1, 44, 10]],
    note: 'A narrow top room with a service lane running out of its door.',
  },
  {
    id: 'A7',
    name: 'North-east hall',
    price: 900000,
    rects: [[48, 1, 66, 10]],
    note: 'A long room in the north-east corner with two pillars and a lane.',
  },
  {
    id: 'A8',
    name: 'East wing',
    price: 3500000,
    rects: [
      [56, 12, 67, 37],
      [55, 34, 55, 37],
    ],
    note: 'A tall far-east wing, with a row of pillars down its open side.',
  },
  {
    id: 'A9',
    name: 'The works',
    price: 9000000,
    rects: [
      [34, 12, 53, 36],
      [54, 12, 54, 32],
    ],
    note: 'The biggest room. A yard bites into its side, so the floor bends around it.',
  },
];

const RAW = MAP_ROWS.join('');
if (RAW.length !== GRID_W * GRID_H) {
  throw new Error('Factory map has the wrong size');
}

export function rawCell(x: number, y: number): string {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return 'X';
  return RAW[y * GRID_W + x];
}

export function terrainAt(x: number, y: number): Terrain {
  switch (rawCell(x, y)) {
    case ' ':
      return 'floor';
    case 'G':
      return 'yard';
    case '.':
      return 'lane';
    default:
      return 'wall';
  }
}

function inRects(x: number, y: number, rects: Rect[]): boolean {
  for (const r of rects) {
    if (x >= r.x && x <= r.x2 && y >= r.y && y <= r.y2) return true;
  }
  return false;
}

const PAID_DEFS: ZoneDef[] = PAID_SPECS.map((spec) => {
  const rects: Rect[] = spec.rects.map(([x, y, x2, y2]) => ({ x, y, x2, y2 }));
  const cells: Array<[number, number]> = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (terrainAt(x, y) === 'floor' && inRects(x, y, rects)) cells.push([x, y]);
    }
  }
  const xs = cells.map(([x]) => x);
  const ys = cells.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const w = Math.max(...xs) - x + 1;
  const h = Math.max(...ys) - y + 1;
  return {
    id: spec.id,
    name: spec.name,
    price: spec.price,
    note: spec.note,
    rects,
    x,
    y,
    w,
    h,
    cx: x + w / 2,
    cy: y + h / 2,
    floorTiles: cells.length,
  };
});

/**
 * Floor-cell ownership: 'A0'..'A9' for room floor, null for walls, yards and
 * service lanes. Rooms never share a floor tile.
 */
const CELL_OWNER: Array<string | null> = (() => {
  const owners: Array<string | null> = new Array(GRID_W * GRID_H).fill(null);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (terrainAt(x, y) !== 'floor') continue;
      const paid = PAID_DEFS.find((z) => inRects(x, y, z.rects));
      owners[y * GRID_W + x] = paid ? paid.id : 'A0';
    }
  }
  return owners;
})();

export const ZONE_BY_ID: Record<string, ZoneDef> = Object.fromEntries(
  PAID_DEFS.map((z) => [z.id, z]),
);

/** All rooms in name order, with the free starter room A0 first. */
export const ZONES: ZoneDef[] = [
  {
    id: 'A0',
    name: 'Main floor',
    price: 0,
    note: 'Your starter floor. The first iron line is already running here.',
    rects: [],
    x: 13,
    y: 16,
    w: 20,
    h: 13,
    cx: 23,
    cy: 22.5,
    floorTiles: 0,
  },
  ...PAID_DEFS,
];

const a0 = ZONES[0];
{
  let minX = GRID_W;
  let minY = GRID_H;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (CELL_OWNER[y * GRID_W + x] === 'A0') {
        count += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  a0.x = minX;
  a0.y = minY;
  a0.w = maxX - minX + 1;
  a0.h = maxY - minY + 1;
  a0.cx = minX + a0.w / 2;
  a0.cy = minY + a0.h / 2;
  a0.floorTiles = count;
  ZONE_BY_ID.A0 = a0;
}

/** The room that owns a floor cell, or undefined for yard, lane and wall. */
export function zoneAt(x: number, y: number): ZoneDef | undefined {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return undefined;
  const id = CELL_OWNER[y * GRID_W + x];
  return id ? ZONE_BY_ID[id] : undefined;
}

export function ownerAt(x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return CELL_OWNER[y * GRID_W + x];
}

export interface FloorRun {
  y: number;
  x: number;
  len: number;
}

/** Row runs of floor cells for one room. Used for map art and lock overlays. */
export function zoneFloorRuns(zoneId: string): FloorRun[] {
  const runs: FloorRun[] = [];
  for (let y = 0; y < GRID_H; y++) {
    let start = -1;
    for (let x = 0; x <= GRID_W; x++) {
      const on = x < GRID_W && ownerAt(x, y) === zoneId;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        runs.push({ y, x: start, len: x - start });
        start = -1;
      }
    }
  }
  return runs;
}

/** Terrain runs for one terrain type, used to build the background image. */
export function terrainRuns(terrain: Terrain): FloorRun[] {
  const runs: FloorRun[] = [];
  for (let y = 0; y < GRID_H; y++) {
    let start = -1;
    for (let x = 0; x <= GRID_W; x++) {
      const on = x < GRID_W && terrainAt(x, y) === terrain;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        runs.push({ y, x: start, len: x - start });
        start = -1;
      }
    }
  }
  return runs;
}
