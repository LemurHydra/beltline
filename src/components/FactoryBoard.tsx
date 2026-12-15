import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  CELL,
  GRID_H,
  GRID_W,
  MACHINES,
  TICK_SECONDS,
  ZONES,
  ZONE_BY_ID,
  fmtMoney,
  getMachineDef,
} from '../game/data';
import type { Dir } from '../game/data';
import { WORLD_H, WORLD_W, zoneAt } from '../game/map';
import {
  buildOccupancy,
  canPlace,
  canUseBeltCell,
  findRoute,
  isInFootprint,
  keyOf,
  machineAt,
  machineCells,
} from '../game/sim';
import type { GameState, Machine, RouteCell, Tool } from '../game/types';
import BeltItemsLayer from './BeltItemsLayer';
import { MachineSprite } from './graphics';
import { TERRAIN_URL, ZONE_FLOOR_PATH } from './mapArt';

export interface FocusRequest {
  zoneId: string;
  nonce: number;
}

interface Props {
  s: GameState;
  tool: Tool;
  selectedId: string | null;
  previewDefId: string | null;
  focusZone: string | null;
  focusRequest: FocusRequest | null;
  onPlace: (x: number, y: number) => void;
  onConnect: (sourceId: string, targetId: string, route: RouteCell[]) => void;
  onPaintBelts: (cells: RouteCell[]) => void;
  onSelect: (id: string | null) => void;
  onSellMachine: (id: string) => void;
  onRemoveBelt: (key: string) => void;
  onLockedCell: (zoneId: string) => void;
  onHint: (text: string, tone?: 'info' | 'warn') => void;
  onCancelTool: () => void;
}

interface Cell {
  x: number;
  y: number;
}

interface Camera {
  /** Centre of the view in world units. */
  cx: number;
  cy: number;
  /** Visible height of the view in world units. */
  span: number;
}

interface PreviewState {
  sourceId: string;
  targetId: string | null;
  route: RouteCell[] | null;
  moved: boolean;
}

const DIR_VEC: Record<Dir, [number, number]> = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
};

const DIR_ANGLE: Record<Dir, number> = {
  right: 0,
  down: 90,
  left: 180,
  up: 270,
};

const DIRS4: Dir[] = ['up', 'right', 'down', 'left'];
const OPPOSITE_DIR: Record<Dir, Dir> = { up: 'down', right: 'left', down: 'up', left: 'right' };
const CW_DIR: Record<Dir, Dir> = { up: 'right', right: 'down', down: 'left', left: 'up' };

function rotateDirCW(dir: Dir): Dir {
  return CW_DIR[dir];
}

function dirBetweenCells(a: Cell, b: Cell): Dir | null {
  if (b.x > a.x) return 'right';
  if (b.x < a.x) return 'left';
  if (b.y > a.y) return 'down';
  if (b.y < a.y) return 'up';
  return null;
}

function dirIntoMachine(cell: Cell, m: { defId: string; x: number; y: number }): Dir | null {
  for (const d of DIRS4) {
    const [dx, dy] = DIR_VEC[d];
    if (isInFootprint(m, cell.x + dx, cell.y + dy)) return d;
  }
  return null;
}

/** Turn a hand-drawn cell chain into belt tiles with sensible directions. */
function paintCellsToRoute(
  cells: Cell[],
  s: GameState,
  sourceId: string | undefined,
  endMachineId: string | undefined,
  fallbackDir: Dir,
): RouteCell[] {
  if (cells.length === 0) return [];
  const route: RouteCell[] = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    let dir: Dir | null = null;
    if (i < cells.length - 1) {
      dir = dirBetweenCells(c, cells[i + 1]);
    } else {
      if (endMachineId) {
        const em = s.machines.find((m) => m.id === endMachineId);
        if (em) dir = dirIntoMachine(c, em);
      }
      if (!dir && cells.length > 1) dir = dirBetweenCells(cells[i - 1], c);
      if (!dir && sourceId) {
        const sm = s.machines.find((m) => m.id === sourceId);
        if (sm) {
          const into = dirIntoMachine(c, sm);
          if (into) dir = OPPOSITE_DIR[into];
        }
      }
      if (!dir) dir = fallbackDir;
    }
    route.push({ x: c.x, y: c.y, dir: dir ?? fallbackDir });
  }
  return route;
}

function findStartCellNearMachine(s: GameState, m: Machine, target: Cell): Cell | null {
  const seen = new Set<string>();
  let best: Cell | null = null;
  let bestDist = Infinity;
  for (const [fx, fy] of machineCells(m)) {
    for (const d of DIRS4) {
      const [dx, dy] = DIR_VEC[d];
      const nx = fx + dx;
      const ny = fy + dy;
      const k = keyOf(nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      if (!canUseBeltCell(s, nx, ny) || machineAt(s, nx, ny)) continue;
      const dist = Math.abs(nx - target.x) + Math.abs(ny - target.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: nx, y: ny };
      }
    }
  }
  return best;
}

/** Add a pointer cell to the paint chain, filling gaps and allowing backtracking. */
function appendPaintCell(s: GameState, path: Cell[], target: Cell): void {
  if (path.length === 0) {
    path.push({ x: target.x, y: target.y });
    return;
  }
  const last = path[path.length - 1];
  if (last.x === target.x && last.y === target.y) return;
  const existing = path.findIndex((c) => c.x === target.x && c.y === target.y);
  if (existing >= 0) {
    path.length = existing + 1;
    return;
  }
  let x = last.x;
  let y = last.y;
  const dx = target.x - x;
  const dy = target.y - y;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const steps: Array<[number, number]> = [];
  if (Math.abs(dx) >= Math.abs(dy)) {
    while (x !== target.x) {
      x += sx;
      steps.push([x, y]);
    }
    while (y !== target.y) {
      y += sy;
      steps.push([x, y]);
    }
  } else {
    while (y !== target.y) {
      y += sy;
      steps.push([x, y]);
    }
    while (x !== target.x) {
      x += sx;
      steps.push([x, y]);
    }
  }
  for (const [nx, ny] of steps) {
    if (!canUseBeltCell(s, nx, ny)) break;
    if (machineAt(s, nx, ny)) break;
    path.push({ x: nx, y: ny });
  }
}

const MIN_SPAN = 8 * CELL;
const DEFAULT_SPAN = 20 * CELL;

function clampValue(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fitMapSpan(aspect: number): number {
  return Math.max(WORLD_H, WORLD_W / aspect);
}

/** Keep the camera inside the map, or centred when the whole map fits. */
function clampCamera(cam: Camera, aspect: number): Camera {
  const span = clampValue(cam.span, MIN_SPAN, fitMapSpan(aspect) * 1.02);
  const halfH = span / 2;
  const halfW = (span * aspect) / 2;
  const cx = WORLD_W <= halfW * 2 ? WORLD_W / 2 : clampValue(cam.cx, halfW, WORLD_W - halfW);
  const cy = WORLD_H <= halfH * 2 ? WORLD_H / 2 : clampValue(cam.cy, halfH, WORLD_H - halfH);
  return { cx, cy, span };
}

function spanToFitZone(zoneId: string, aspect: number): number {
  const z = ZONE_BY_ID[zoneId];
  if (!z) return DEFAULT_SPAN;
  const pad = z.id === 'A0' ? 1.6 : 1.9;
  const w = (z.w + pad * 2) * CELL;
  const h = (z.h + pad * 2) * CELL;
  const maxSpan = fitMaxSpan(aspect);
  return clampValue(Math.max(h, w / aspect), MIN_SPAN, maxSpan);
}

function fitMaxSpan(aspect: number): number {
  return fitMapSpan(aspect) * 1.02;
}

/* Belt tracks are drawn arm by arm, from each tile centre to the edge it
   shares with the next belt or machine. Layers are painted across the whole
   board so joins between tiles stay seamless. */
const BELT_LAYERS = [
  { id: 'shadow', color: '#06171A', width: 34, opacity: 0.55 },
  { id: 'casing', color: '#1C4844', width: 28, opacity: 1 },
  { id: 'surface', color: '#337066', width: 22, opacity: 1 },
];

interface BeltArm {
  dir: Dir;
  /** Length from the tile centre to the end of the arm. */
  len: number;
  /** 1 = goods leave along the arm, -1 = goods come in along the arm. */
  flow: 1 | -1;
}

function beltArms(
  belts: GameState['belts'],
  occ: ReturnType<typeof buildOccupancy>,
  x: number,
  y: number,
  dir: Dir,
): BeltArm[] {
  const arms: BeltArm[] = [];
  const [vx, vy] = DIR_VEC[dir];
  const forwardKey = keyOf(x + vx, y + vy);
  const forward = !!belts[forwardKey] || occ.has(forwardKey);
  // The exit arm reaches the tile edge when a belt or machine is ahead.
  // Otherwise it ends in a short rounded stub.
  arms.push({ dir, len: forward ? CELL / 2 : 16, flow: 1 });

  for (const d of DIRS4) {
    if (d === dir) continue;
    const [dx, dy] = DIR_VEC[d];
    const nx = x + dx;
    const ny = y + dy;
    const nk = keyOf(nx, ny);
    const nb = belts[nk];
    if (nb) {
      // Draw an entry arm when the neighbour belt points into this tile.
      const [ndx, ndy] = DIR_VEC[nb.dir];
      if (nx + ndx === x && ny + ndy === y) arms.push({ dir: d, len: CELL / 2, flow: -1 });
    } else if (occ.has(nk)) {
      // A belt next to a machine connects to it on that side.
      arms.push({ dir: d, len: CELL / 2, flow: -1 });
    }
  }
  return arms;
}

interface BeltPort {
  key: string;
  /** Midpoint of the edge shared by a machine and a belt tile. */
  x: number;
  y: number;
  /** Rotation so local +x points away from the machine, toward the belt. */
  angle: number;
}

function machinePorts(s: GameState): BeltPort[] {
  const out: BeltPort[] = [];
  const seen = new Set<string>();
  for (const m of s.machines) {
    for (const [fx, fy] of machineCells(m)) {
      for (const d of DIRS4) {
        const [dx, dy] = DIR_VEC[d];
        const nx = fx + dx;
        const ny = fy + dy;
        const nk = keyOf(nx, ny);
        if (!s.belts[nk]) continue;
        const key = `${m.id}:${nk}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          key,
          x: (fx + nx + 1) * (CELL / 2),
          y: (fy + ny + 1) * (CELL / 2),
          angle: DIR_ANGLE[d],
        });
      }
    }
  }
  return out;
}

export default function FactoryBoard({
  s,
  tool,
  selectedId,
  previewDefId,
  focusZone,
  focusRequest,
  onPlace,
  onConnect,
  onPaintBelts,
  onSelect,
  onSellMachine,
  onRemoveBelt,
  onLockedCell,
  onHint,
  onCancelTool,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef({ w: 800, h: 600 });
  const aspectRef = useRef(800 / 600);
  const [aspect, setAspect] = useState(800 / 600);
  const initialCamera: Camera = {
    cx: ZONE_BY_ID.A0.cx * CELL,
    cy: ZONE_BY_ID.A0.cy * CELL,
    span: DEFAULT_SPAN,
  };
  const [camera, setCameraState] = useState<Camera>(initialCamera);
  const cameraRef = useRef<Camera>(initialCamera);

  const [hover, setHover] = useState<Cell | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const previewRef = useRef<PreviewState | null>(null);
  const [paintPreview, setPaintPreview] = useState<{ route: RouteCell[]; endMachineId: string | null } | null>(null);
  const lastDirRef = useRef<Dir>('right');
  const [beltDirHint, setBeltDirHint] = useState<Dir>('right');
  const dragRef = useRef<{
    mode: 'connect' | 'erase' | 'pan' | 'tap-place' | 'tap-remove' | 'paint';
    sourceId?: string;
    startX: number;
    startY: number;
    pointerId: number;
    moved: boolean;
    startCamera?: Camera;
    cellX?: number;
    cellY?: number;
    path?: Cell[];
    endMachineId?: string | null;
    startCellKey?: string;
    startExisting?: boolean;
    startDir?: Dir;
  } | null>(null);
  const erasedRef = useRef<Set<string>>(new Set());
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ d0: number; span0: number } | null>(null);

  const commitCamera = useCallback((next: Camera) => {
    const clamped = clampCamera(next, aspectRef.current);
    cameraRef.current = clamped;
    setCameraState(clamped);
  }, []);

  const setPreviewBoth = (next: PreviewState | null) => {
    previewRef.current = next;
    setPreview(next);
  };

  const previewPaint = (drag: {
    path?: Cell[];
    sourceId?: string;
    endMachineId?: string | null;
    startExisting?: boolean;
    startDir?: Dir;
  }) => {
    const path = drag.path ?? [];
    const fallback =
      drag.startExisting && drag.startDir && path.length <= 1 ? drag.startDir : lastDirRef.current;
    const route = paintCellsToRoute(path, s, drag.sourceId, drag.endMachineId ?? undefined, fallback);
    if (route.length === 0) {
      setPaintPreview(null);
      return;
    }
    setPaintPreview({ route, endMachineId: drag.endMachineId ?? null });
  };

  const extendPaintForCell = (cell: Cell) => {
    const drag = dragRef.current;
    if (!drag || drag.mode !== 'paint') return;
    if (!drag.path) drag.path = [];
    const path = drag.path;
    const targetMachine = machineAt(s, cell.x, cell.y);

    if (drag.sourceId) {
      const source = s.machines.find((m) => m.id === drag.sourceId);
      if (!source) return;
      if (targetMachine) {
        if (targetMachine.id === drag.sourceId) {
          previewPaint(drag);
          return;
        }
        if (path.length > 0 && dirIntoMachine(path[path.length - 1], targetMachine)) {
          drag.endMachineId = targetMachine.id;
          previewPaint(drag);
        }
        return;
      }
      drag.endMachineId = null;
      if (!canUseBeltCell(s, cell.x, cell.y)) return;
      if (path.length === 0) {
        const start = findStartCellNearMachine(s, source, cell);
        if (!start) return;
        path.push(start);
        if (start.x === cell.x && start.y === cell.y) {
          previewPaint(drag);
          return;
        }
      }
      appendPaintCell(s, path, cell);
      previewPaint(drag);
      return;
    }

    if (targetMachine) {
      if (path.length > 0 && dirIntoMachine(path[path.length - 1], targetMachine)) {
        drag.endMachineId = targetMachine.id;
        previewPaint(drag);
      }
      return;
    }
    drag.endMachineId = null;
    if (!canUseBeltCell(s, cell.x, cell.y)) return;
    if (path.length === 0) path.push({ x: cell.x, y: cell.y });
    else appendPaintCell(s, path, cell);
    previewPaint(drag);
  };

  /** Frame one room in the middle of the board. */
  const frameZone = useCallback(
    (zoneId: string) => {
      const z = ZONE_BY_ID[zoneId];
      if (!z) return;
      commitCamera({
        cx: z.cx * CELL,
        cy: z.cy * CELL,
        span: spanToFitZone(zoneId, aspectRef.current),
      });
    },
    [commitCamera],
  );

  const frameMain = useCallback(() => {
    const z = ZONE_BY_ID.A0;
    commitCamera({
      cx: z.cx * CELL,
      cy: z.cy * CELL,
      span: Math.max(DEFAULT_SPAN, spanToFitZone('A0', aspectRef.current)),
    });
  }, [commitCamera]);

  const fitWholeMap = useCallback(() => {
    commitCamera({ cx: WORLD_W / 2, cy: WORLD_H / 2, span: fitMapSpan(aspectRef.current) });
  }, [commitCamera]);

  /** Zoom around a screen point, or around the centre when no point is given. */
  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const old = cameraRef.current;
      const a = aspectRef.current;
      const newSpan = clampValue(old.span * factor, MIN_SPAN, fitMapSpan(a) * 1.02);
      if (clientX !== undefined && clientY !== undefined && svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        const offX = clientX - (rect.left + rect.width / 2);
        const offY = clientY - (rect.top + rect.height / 2);
        const wppOld = old.span / Math.max(1, rect.height);
        const wppNew = newSpan / Math.max(1, rect.height);
        commitCamera({
          cx: old.cx + offX * (wppOld - wppNew),
          cy: old.cy + offY * (wppOld - wppNew),
          span: newSpan,
        });
      } else {
        commitCamera({ ...old, span: newSpan });
      }
    },
    [commitCamera],
  );

  /* Measure the board and keep the camera valid when the window changes size. */
  useLayoutEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    let first = true;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 10 || h < 10) return;
      const nextAspect = w / h;
      sizeRef.current = { w, h };
      aspectRef.current = nextAspect;
      setAspect(nextAspect);
      if (first) {
        first = false;
        const z = ZONE_BY_ID.A0;
        commitCamera({
          cx: z.cx * CELL,
          cy: z.cy * CELL,
          span: Math.max(DEFAULT_SPAN, spanToFitZone('A0', nextAspect)),
        });
      } else {
        commitCamera(cameraRef.current);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [commitCamera]);

  /* Frame a room when the Floor panel or a purchase asks for it. */
  useEffect(() => {
    if (focusRequest) frameZone(focusRequest.zoneId);
  }, [focusRequest, frameZone]);

  /* Mouse wheel and trackpad pinch zoom. */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const raw = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const dy = clampValue(raw, -220, 220);
      zoomAt(Math.exp(dy * 0.0015), e.clientX, e.clientY);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  /* Clear previews when the player switches tool. */
  useEffect(() => {
    setPreviewBoth(null);
    setPaintPreview(null);
  }, [tool]);

  const cellFromEvent = (clientX: number, clientY: number): Cell | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    const x = Math.floor(local.x / CELL);
    const y = Math.floor(local.y / CELL);
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
    return { x, y };
  };

  const startPan = (e: ReactPointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      mode: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      moved: false,
      startCamera: { ...cameraRef.current },
    };
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture can fail on some browsers. Panning still works inside the board.
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        dragRef.current = null;
        setPreviewBoth(null);
        setPaintPreview(null);
        const pts = [...pointersRef.current.values()];
        pinchRef.current = {
          d0: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
          span0: cameraRef.current.span,
        };
        return;
      }
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const cell = cellFromEvent(e.clientX, e.clientY);
    if (!cell) {
      startPan(e);
      return;
    }

    const zone = zoneAt(cell.x, cell.y);
    if (zone && !s.zones.includes(zone.id)) {
      onLockedCell(zone.id);
      return;
    }

    const target = machineAt(s, cell.x, cell.y);
    const isTouch = e.pointerType === 'touch';

    // On touch, wait for the finger to lift before placing, selling or removing,
    // so that putting a second finger down for pinch zoom cannot trigger an action.
    const startTap = (mode: 'tap-place' | 'tap-remove') => {
      dragRef.current = {
        mode,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
        cellX: cell.x,
        cellY: cell.y,
      };
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture issues; the action still runs on pointerup.
      }
    };

    // Build mode places on empty cells. A click places a machine; a drag from
    // empty floor moves the map instead, so panning works even while placing.
    // Pressing on a machine starts a belt, so dragging from one machine to
    // another works right after placing.
    if (tool === 'build' && previewDefId && !target) {
      e.preventDefault();
      dragRef.current = {
        mode: 'tap-place',
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
        cellX: cell.x,
        cellY: cell.y,
        startCamera: { ...cameraRef.current },
      };
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture issues; the placement still runs on pointerup.
      }
      return;
    }

    if (tool === 'remove') {
      e.preventDefault();
      if (isTouch) {
        startTap('tap-remove');
        return;
      }
      erasedRef.current = new Set();
      dragRef.current = {
        mode: 'erase',
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
      };
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture issues; removal still works.
      }
      if (target) {
        onSellMachine(target.id);
      } else if (s.belts[keyOf(cell.x, cell.y)]) {
        const k = keyOf(cell.x, cell.y);
        erasedRef.current.add(k);
        onRemoveBelt(k);
      }
      return;
    }

    if (tool === 'belt') {
      if (!target && !canUseBeltCell(s, cell.x, cell.y)) {
        startPan(e);
        return;
      }
      e.preventDefault();
      const existing = !target ? s.belts[keyOf(cell.x, cell.y)] : undefined;
      const startCell = { x: cell.x, y: cell.y };
      const drag: NonNullable<typeof dragRef.current> = {
        mode: 'paint',
        sourceId: target?.id,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
        path: target ? [] : [startCell],
        endMachineId: null,
        startCellKey: existing ? keyOf(cell.x, cell.y) : undefined,
        startExisting: !!existing,
        startDir: existing?.dir,
      };
      dragRef.current = drag;
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Without capture, pointerup on the SVG still ends the paint drag.
      }
      if (!target && !existing) previewPaint(drag);
      return;
    }

    const m = target;
    if (m) {
      e.preventDefault();
      dragRef.current = {
        mode: 'connect',
        sourceId: m.id,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
      };
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Without capture, pointerup on the SVG still ends the drag.
      }
    } else {
      // Empty floor, yard, lane or wall: drag to move the map; a plain click clears selection.
      startPan(e);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinchRef.current && pointersRef.current.size >= 2) {
        const pts = [...pointersRef.current.values()];
        const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const nextSpan = clampValue(
          pinchRef.current.span0 * (pinchRef.current.d0 / dist),
          MIN_SPAN,
          fitMapSpan(aspectRef.current) * 1.02,
        );
        commitCamera({ ...cameraRef.current, span: nextSpan });
        return;
      }
    }

    const cell = cellFromEvent(e.clientX, e.clientY);
    if (cell) setHover(cell);
    else if (!dragRef.current) setHover(null);

    const drag = dragRef.current;
    if (!drag) return;

    // A click that moves turns into a map pan instead of placing a machine.
    if (drag.mode === 'tap-place') {
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
        drag.moved = true;
        drag.mode = 'pan';
      } else if (!drag.moved) {
        return;
      }
    }

    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
      if (!drag.moved || !drag.startCamera) return;
      const wpp = drag.startCamera.span / Math.max(1, sizeRef.current.h);
      commitCamera({
        ...drag.startCamera,
        cx: drag.startCamera.cx - dx * wpp,
        cy: drag.startCamera.cy - dy * wpp,
      });
      return;
    }

    if (!cell) return;

    if (drag.mode === 'tap-remove') {
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7) {
        drag.moved = true;
        drag.mode = 'erase';
        erasedRef.current = new Set();
        if (drag.cellX !== undefined && drag.cellY !== undefined) {
          const startKey = keyOf(drag.cellX, drag.cellY);
          if (s.belts[startKey]) {
            erasedRef.current.add(startKey);
            onRemoveBelt(startKey);
          }
        }
      } else {
        return;
      }
    }

    if (drag.mode === 'erase') {
      const m = machineAt(s, cell.x, cell.y);
      if (m) return;
      const k = keyOf(cell.x, cell.y);
      if (s.belts[k] && !erasedRef.current.has(k)) {
        erasedRef.current.add(k);
        onRemoveBelt(k);
      }
      return;
    }

    if (drag.mode === 'paint') {
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
        drag.moved = true;
        setPreviewBoth(null);
      }
      if (!drag.moved) return;
      extendPaintForCell(cell);
      return;
    }

    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) {
      drag.moved = true;
    }
    if (!drag.moved || !drag.sourceId) return;

    const m = machineAt(s, cell.x, cell.y);
    if (m && m.id !== drag.sourceId) {
      const route = findRoute(s, drag.sourceId, m.id);
      setPreviewBoth({ sourceId: drag.sourceId, targetId: m.id, route, moved: true });
    } else {
      setPreviewBoth({ sourceId: drag.sourceId, targetId: null, route: null, moved: true });
    }
  };

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
    }
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try {
      if (svgRef.current?.hasPointerCapture(e.pointerId)) {
        svgRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release problems.
    }

    if (drag.mode === 'tap-place') {
      if (!drag.moved && drag.cellX !== undefined && drag.cellY !== undefined) onPlace(drag.cellX, drag.cellY);
      return;
    }

    if (drag.mode === 'tap-remove') {
      if (drag.moved || drag.cellX === undefined || drag.cellY === undefined) return;
      const m = machineAt(s, drag.cellX, drag.cellY);
      if (m) {
        onSellMachine(m.id);
      } else {
        const k = keyOf(drag.cellX, drag.cellY);
        if (s.belts[k]) onRemoveBelt(k);
      }
      return;
    }

    if (drag.mode === 'erase') return;

    if (drag.mode === 'pan') {
      if (!drag.moved) onSelect(null);
      return;
    }

    if (drag.mode === 'paint') {
      setPaintPreview(null);
      const path = drag.path ?? [];
      if (!drag.moved) {
        if (drag.sourceId) {
          onSelect(drag.sourceId);
          return;
        }
        if (drag.startExisting && drag.startDir && path[0]) {
          const dir = rotateDirCW(drag.startDir);
          lastDirRef.current = dir;
          setBeltDirHint(dir);
          onPaintBelts([{ x: path[0].x, y: path[0].y, dir }]);
          return;
        }
        if (path[0]) {
          const route = paintCellsToRoute([path[0]], s, undefined, undefined, lastDirRef.current);
          if (route.length > 0) {
            lastDirRef.current = route[route.length - 1].dir;
            setBeltDirHint(lastDirRef.current);
            onPaintBelts(route);
          }
        }
        return;
      }
      const fallback =
        drag.startExisting && drag.startDir && path.length <= 1 ? drag.startDir : lastDirRef.current;
      const route = paintCellsToRoute(path, s, drag.sourceId, drag.endMachineId ?? undefined, fallback);
      if (route.length > 0) {
        lastDirRef.current = route[route.length - 1].dir;
        setBeltDirHint(lastDirRef.current);
        onPaintBelts(route);
      } else if (drag.sourceId) {
        onHint('Drag over free floor tiles to draw a belt from this machine.', 'info');
      }
      return;
    }

    if (!drag.moved) {
      if (drag.sourceId) {
        if (tool === 'build') onCancelTool();
        onSelect(drag.sourceId);
      }
      setPreviewBoth(null);
      return;
    }

    const p = previewRef.current;
    if (p?.route && p.targetId) {
      onConnect(p.sourceId, p.targetId, p.route);
    } else if (p?.targetId) {
      onHint('No clear path. Walls, locked rooms and machines block belts. Try another route or room.', 'warn');
    } else {
      onHint('Drop on another machine to lay a belt.', 'info');
    }
    setPreviewBoth(null);
  };

  const cancelDrag = () => {
    dragRef.current = null;
    pinchRef.current = null;
    pointersRef.current.clear();
    setPreviewBoth(null);
    setPaintPreview(null);
  };

  const handleContextMenu = (e: ReactMouseEvent<SVGSVGElement>) => {
    e.preventDefault();
    const cell = cellFromEvent(e.clientX, e.clientY);
    if (!cell) return;
    const m = machineAt(s, cell.x, cell.y);
    if (m) {
      onSellMachine(m.id);
      return;
    }
    if (tool === 'build') {
      onCancelTool();
      return;
    }
    const k = keyOf(cell.x, cell.y);
    if (s.belts[k]) onRemoveBelt(k);
  };

  const handlePointerLeave = () => {
    if (!dragRef.current) setHover(null);
  };

  const beltEntries = useMemo(() => Object.entries(s.belts), [s.belts]);
  const occ = buildOccupancy(s.machines);
  const ports = machinePorts(s);
  const beltRibTime = `${(TICK_SECONDS / Math.max(1, s.speed) / 2).toFixed(3)}s`;
  const beltGeom = beltEntries.map(([key, belt]) => {
    const [x, y] = key.split(',').map(Number);
    return { key, x, y, dir: belt.dir, arms: beltArms(s.belts, occ, x, y, belt.dir) };
  });

  const ghost =
    tool === 'build' && previewDefId && hover && MACHINES[previewDefId]
      ? {
          defId: previewDefId,
          x: hover.x,
          y: hover.y,
          check: canPlace(s, previewDefId, hover.x, hover.y),
        }
      : null;

  const previewRoute = preview?.route ?? null;
  const previewSource = preview?.sourceId ? s.machines.find((m) => m.id === preview.sourceId) : undefined;
  const previewTarget =
    preview?.targetId ? s.machines.find((m) => m.id === preview.targetId) : undefined;

  const halfH = camera.span / 2;
  const halfW = halfH * aspect;
  const viewBox = `${camera.cx - halfW} ${camera.cy - halfH} ${halfW * 2} ${camera.span}`;
  const miniView = {
    x: (camera.cx - halfW) / CELL,
    y: (camera.cy - halfH) / CELL,
    w: (halfW * 2) / CELL,
    h: camera.span / CELL,
  };

  const orderedMachines = selectedId
    ? [...s.machines].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId))
    : s.machines;

  // Lock chips stay readable when zoomed out by growing a little with the camera span.
  const chipScale = clampValue(Math.pow(camera.span / DEFAULT_SPAN, 0.55), 1, 1.9);

  return (
    <div className="map-shell" ref={shellRef}>
      <svg
        ref={svgRef}
        className={`board-svg${s.paused ? ' is-paused' : ''} tool-${tool}`}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
        role="application"
        aria-label="Factory floor. Rooms have irregular walls and pillars. Drag from one machine to another to lay a belt. Drag empty floor to move the map. Scroll or pinch to zoom. Right-click sells or removes."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onPointerLeave={handlePointerLeave}
        onContextMenu={handleContextMenu}
        onDragStart={(e) => e.preventDefault()}
      >
        <defs>
          <pattern id="lock-hatch" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="18" height="18" fill="transparent" />
            <rect x="0" y="0" width="5" height="18" fill="rgba(247,241,227,0.06)" />
          </pattern>
        </defs>

        {/* Terrain image: walls, yards, service lanes and room floor */}
        <image
          href={TERRAIN_URL}
          x={0}
          y={0}
          width={WORLD_W}
          height={WORLD_H}
          preserveAspectRatio="none"
          pointerEvents="none"
        />

        {/* Room marks, locked rooms and focus frame */}
        <g className="rooms-layer">
          {ZONES.map((z) => {
            if (!s.zones.includes(z.id)) return null;
            const markSize = Math.min(z.w * CELL * 0.34, z.h * CELL * 0.34, 440);
            return (
              <text
                key={`mark-${z.id}`}
                x={z.cx * CELL}
                y={z.cy * CELL}
                textAnchor="middle"
                dominantBaseline="central"
                className="room-mark"
                fontSize={markSize}
                pointerEvents="none"
              >
                {z.id}
              </text>
            );
          })}

          {ZONES.filter((z) => !s.zones.includes(z.id)).map((z) => {
            const cx = z.cx * CELL;
            const cy = z.cy * CELL;
            const focused = focusZone === z.id;
            const path = ZONE_FLOOR_PATH[z.id];
            return (
              <g key={`locked-${z.id}`}>
                <path d={path} fill="rgba(7,25,29,0.72)" pointerEvents="none" />
                <path d={path} fill="url(#lock-hatch)" pointerEvents="none" />
                <g
                  className="lock-chip"
                  transform={`translate(${cx} ${cy}) scale(${chipScale})`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onLockedCell(z.id);
                  }}
                >
                  <rect
                    x={-140}
                    y={-33}
                    width={280}
                    height={66}
                    rx={33}
                    fill="#F4EDDD"
                    stroke={focused ? '#F26A2E' : '#0D2326'}
                    strokeWidth={focused ? 5 : 3}
                  />
                  <circle cx={-106} cy={0} r={17} fill="#F26A2E" stroke="#0D2326" strokeWidth={2.6} />
                  <rect x={-112.5} y={-1.5} width={13} height={10} rx={2.4} fill="#F7F1E3" />
                  <path
                    d="M-109.8 -1.5v-3.2a3.6 3.6 0 0 1 7.2 0v3.2"
                    fill="none"
                    stroke="#F7F1E3"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                  <text
                    x={12}
                    y={9.5}
                    textAnchor="middle"
                    className="lock-chip-text"
                    fontSize={28}
                    fontWeight={800}
                    fill="#0D2326"
                    pointerEvents="none"
                  >
                    <tspan fill="#B8451A">{z.id}</tspan>
                    <tspan dx={12}>{fmtMoney(z.price)}</tspan>
                  </text>
                </g>
              </g>
            );
          })}

          {focusZone && ZONE_BY_ID[focusZone] && (
            <rect
              x={(ZONE_BY_ID[focusZone].x - 0.45) * CELL}
              y={(ZONE_BY_ID[focusZone].y - 0.45) * CELL}
              width={(ZONE_BY_ID[focusZone].w + 0.9) * CELL}
              height={(ZONE_BY_ID[focusZone].h + 0.9) * CELL}
              rx={18}
              fill="none"
              stroke="#F26A2E"
              strokeWidth={4}
              strokeDasharray="16 12"
              pointerEvents="none"
            />
          )}
        </g>

        {/* Belt tracks: continuous arms from each tile centre to the shared edge */}
        <g className="belts-under" pointerEvents="none">
          {BELT_LAYERS.map((layer) => (
            <g key={layer.id}>
              {beltGeom.map((g) => {
                const cx = g.x * CELL + CELL / 2;
                const cy = g.y * CELL + CELL / 2;
                return g.arms.map((arm, ai) => {
                  const [vx, vy] = DIR_VEC[arm.dir];
                  return (
                    <line
                      key={`${layer.id}-${g.key}-${ai}`}
                      x1={cx}
                      y1={cy}
                      x2={cx + vx * arm.len}
                      y2={cy + vy * arm.len}
                      stroke={layer.color}
                      strokeWidth={layer.width}
                      opacity={layer.opacity}
                      strokeLinecap="round"
                    />
                  );
                });
              })}
            </g>
          ))}
          <g className="belt-treads">
            {beltGeom.map((g) => {
              const cx = g.x * CELL + CELL / 2;
              const cy = g.y * CELL + CELL / 2;
              return g.arms.map((arm, ai) => {
                if (arm.len < CELL / 2) return null;
                const [vx, vy] = DIR_VEC[arm.dir];
                return (
                  <line
                    key={`tread-${g.key}-${ai}`}
                    className={`belt-tread${arm.flow < 0 ? ' is-reverse' : ''}`}
                    x1={cx}
                    y1={cy}
                    x2={cx + vx * arm.len}
                    y2={cy + vy * arm.len}
                    stroke="#7DC4B5"
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray="4 12"
                    opacity={0.4}
                    style={{ animationDuration: beltRibTime }}
                  />
                );
              });
            })}
          </g>
        </g>

        {/* Belt arrows */}
        <g className="belts-top" pointerEvents="none">
          {beltEntries.map(([key, belt]) => {
            const [x, y] = key.split(',').map(Number);
            const cx = x * CELL + CELL / 2;
            const cy = y * CELL + CELL / 2;
            const [dx, dy] = DIR_VEC[belt.dir];
            return (
              <path
                key={`arrow-${key}`}
                d="M -4.5 -7 L 3.2 0 L -4.5 7"
                fill="none"
                stroke="#CDEDE3"
                strokeWidth={3.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
                transform={`translate(${cx + dx * 11} ${cy + dy * 11}) rotate(${DIR_ANGLE[belt.dir]})`}
              />
            );
          })}
        </g>

        {/* Goods riding the belts glide continuously along tracks and into machines */}
        <BeltItemsLayer s={s} />

        {/* Machines */}
        <g className="machines-layer">
          {orderedMachines.map((m) => {
            const selected = m.id === selectedId;
            const def = getMachineDef(m.defId);
            const w = def.w * CELL;
            const h = def.h * CELL;
            return (
              <g
                key={m.id}
                transform={`translate(${m.x * CELL} ${m.y * CELL})`}
                className={`placed-machine${selected ? ' is-selected' : ''}`}
              >
                <title>{`${def.name} · ${def.w}×${def.h} tiles`}</title>
                {selected && (
                  <rect
                    x={1}
                    y={0}
                    width={w - 2}
                    height={h - 2}
                    rx={16}
                    fill="rgba(255,226,168,0.08)"
                    stroke="#FFE2A8"
                    strokeWidth={3.4}
                    strokeDasharray="12 9"
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                )}
                <MachineSprite defId={m.defId} status={m.status} animate />
              </g>
            );
          })}
        </g>

        {/* Conveyor ports: collars on the machine edge where a belt meets it */}
        <g className="ports-layer" pointerEvents="none">
          {ports.map((p) => (
            <g key={`port-${p.key}`} transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}>
              <rect x={-14} y={-17} width={18} height={34} rx={5} fill="#0A2024" stroke="#06171A" strokeWidth={2.4} />
              <rect x={-11} y={-10.5} width={14} height={21} rx={3} fill="#337066" />
              <rect x={-11} y={-10.5} width={5} height={21} rx={2} fill="#071D20" />
              <line x1={-7.5} y1={-8} x2={1.5} y2={-8} stroke="#5CA99B" strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
              <circle cx={-9.5} cy={-13.2} r={1.25} fill="#33605C" />
              <circle cx={-9.5} cy={13.2} r={1.25} fill="#33605C" />
            </g>
          ))}
        </g>

        {/* Route preview while dragging from machine to machine */}
        {previewRoute && previewSource && previewTarget && (() => {
          const sDef = getMachineDef(previewSource.defId);
          const tDef = getMachineDef(previewTarget.defId);
          return (
            <g className="route-preview" pointerEvents="none">
              {previewRoute.map((c, i) => {
                const cx = c.x * CELL + CELL / 2;
                const cy = c.y * CELL + CELL / 2;
                const [dx, dy] = DIR_VEC[c.dir];
                return (
                  <g key={`route-${i}-${c.x}-${c.y}`}>
                    <rect
                      x={c.x * CELL + 4}
                      y={c.y * CELL + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      rx={8}
                      fill="rgba(108,197,176,0.24)"
                    />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={cx + dx * 27}
                      y2={cy + dy * 27}
                      stroke="#B7F1E2"
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeDasharray="3 9"
                    />
                    <circle cx={cx} cy={cy} r={7} fill="#B7F1E2" />
                  </g>
                );
              })}
              <rect
                x={previewSource.x * CELL + 1}
                y={previewSource.y * CELL}
                width={sDef.w * CELL - 2}
                height={sDef.h * CELL - 2}
                rx={16}
                fill="rgba(108,197,176,0.1)"
                stroke="#9CEBD8"
                strokeWidth={3.6}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
              <rect
                x={previewTarget.x * CELL + 1}
                y={previewTarget.y * CELL}
                width={tDef.w * CELL - 2}
                height={tDef.h * CELL - 2}
                rx={16}
                fill="rgba(242,193,78,0.1)"
                stroke="#FFD27A"
                strokeWidth={3.8}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
            </g>
          );
        })()}

        {/* Free belt painting preview */}
        {paintPreview && paintPreview.route.length > 0 && (() => {
          const endM = paintPreview.endMachineId
            ? s.machines.find((m) => m.id === paintPreview.endMachineId)
            : undefined;
          const endDef = endM ? getMachineDef(endM.defId) : undefined;
          return (
            <g className="route-preview paint-preview" pointerEvents="none">
              {paintPreview.route.map((c, i) => {
                const cx = c.x * CELL + CELL / 2;
                const cy = c.y * CELL + CELL / 2;
                const [dx, dy] = DIR_VEC[c.dir];
                const existing = s.belts[keyOf(c.x, c.y)];
                const changing = !!existing && existing.dir !== c.dir;
                return (
                  <g key={`paint-${i}-${c.x}-${c.y}`}>
                    <rect
                      x={c.x * CELL + 4}
                      y={c.y * CELL + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      rx={8}
                      fill={changing ? 'rgba(255,210,122,0.22)' : 'rgba(108,197,176,0.24)'}
                      stroke={changing ? '#FFD27A' : '#9CEBD8'}
                      strokeWidth={2.4}
                      strokeDasharray="7 6"
                    />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={cx + dx * 27}
                      y2={cy + dy * 27}
                      stroke="#B7F1E2"
                      strokeWidth={4.4}
                      strokeLinecap="round"
                      strokeDasharray="3 9"
                    />
                    <circle cx={cx} cy={cy} r={5.5} fill="#B7F1E2" />
                  </g>
                );
              })}
              {endM && endDef && (
                <rect
                  x={endM.x * CELL + 1}
                  y={endM.y * CELL}
                  width={endDef.w * CELL - 2}
                  height={endDef.h * CELL - 2}
                  rx={16}
                  fill="rgba(242,193,78,0.1)"
                  stroke="#FFD27A"
                  strokeWidth={3.8}
                  strokeDasharray="10 8"
                  strokeLinecap="round"
                />
              )}
            </g>
          );
        })()}

        {/* Target highlighted but blocked */}
        {preview && preview.moved && preview.targetId && !preview.route && previewTarget && (() => {
          const tDef = getMachineDef(previewTarget.defId);
          const tw = tDef.w * CELL;
          const th = tDef.h * CELL;
          return (
            <g pointerEvents="none">
              <rect
                x={previewTarget.x * CELL + 2}
                y={previewTarget.y * CELL + 1}
                width={tw - 4}
                height={th - 3}
                rx={16}
                fill="rgba(229,107,93,0.12)"
                stroke="#F08B7D"
                strokeWidth={3.6}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
              <g transform={`translate(${previewTarget.x * CELL + tw / 2} ${previewTarget.y * CELL + th / 2})`}>
                <circle r={22} fill="#F7F1E3" stroke="#0D2326" strokeWidth={3} />
                <path d="M-8 -8 8 8M8 -8 -8 8" stroke="#C84636" strokeWidth={5} strokeLinecap="round" />
              </g>
            </g>
          );
        })()}

        {/* Hover caret for belt mode */}
        {tool === 'belt' && hover && !preview && !paintPreview && (
          <g pointerEvents="none">
            <rect
              x={hover.x * CELL + 4}
              y={hover.y * CELL + 4}
              width={CELL - 8}
              height={CELL - 8}
              rx={8}
              fill="rgba(183,241,226,0.10)"
              stroke="#B7F1E2"
              strokeWidth={3.4}
              strokeDasharray="8 7"
            />
            <path
              d="M -4.5 -7 L 3.2 0 L -4.5 7"
              fill="none"
              stroke="#B7F1E2"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
              transform={`translate(${hover.x * CELL + CELL / 2 + DIR_VEC[beltDirHint][0] * 8} ${hover.y * CELL + CELL / 2 + DIR_VEC[beltDirHint][1] * 8}) rotate(${DIR_ANGLE[beltDirHint]})`}
            />
          </g>
        )}

        {/* Ghost machine while placing */}
        {ghost && (() => {
          const gDef = getMachineDef(ghost.defId);
          const gw = gDef.w * CELL;
          const gh = gDef.h * CELL;
          return (
            <g
              className="placement-ghost"
              transform={`translate(${ghost.x * CELL} ${ghost.y * CELL})`}
              pointerEvents="none"
            >
              {ghost.check.ok ? (
                <>
                  <rect x={2} y={2} width={gw - 4} height={gh - 4} rx={14} fill="rgba(108,197,176,0.2)" />
                  <g opacity={0.84}>
                    <MachineSprite defId={ghost.defId} />
                  </g>
                  <rect
                    x={3}
                    y={2}
                    width={gw - 6}
                    height={gh - 5}
                    rx={14}
                    fill="none"
                    stroke="#9CEBD8"
                    strokeWidth={4}
                    strokeDasharray="11 8"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <rect x={4} y={4} width={gw - 8} height={gh - 8} rx={14} fill="rgba(229,107,93,0.2)" />
                  <g opacity={0.34}>
                    <MachineSprite defId={ghost.defId} />
                  </g>
                  <rect
                    x={4}
                    y={4}
                    width={gw - 8}
                    height={gh - 8}
                    rx={14}
                    fill="none"
                    stroke="#F08B7D"
                    strokeWidth={4}
                    strokeDasharray="11 8"
                    strokeLinecap="round"
                  />
                  <g transform={`translate(${gw / 2} ${gh / 2})`}>
                    <circle r={20} fill="#F7F1E3" stroke="#0D2326" strokeWidth={3} />
                    <path d="M-8 -8 8 8M8 -8 -8 8" stroke="#C84636" strokeWidth={5} strokeLinecap="round" />
                  </g>
                </>
              )}
            </g>
          );
        })()}
      </svg>

      <div className="map-ctl" role="group" aria-label="Map controls">
        <button type="button" onClick={() => zoomAt(0.8)} title="Zoom in" aria-label="Zoom in" data-testid="zoom-in">
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" onClick={() => zoomAt(1.25)} title="Zoom out" aria-label="Zoom out" data-testid="zoom-out">
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
        </button>
        <span className="map-ctl-gap" aria-hidden="true" />
        <button type="button" onClick={frameMain} title="Center on the main floor" aria-label="Center on the main floor" data-testid="frame-main">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          </svg>
        </button>
        <button type="button" onClick={fitWholeMap} title="Show the whole map" aria-label="Show the whole map" data-testid="fit-map">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="8.5" y="9" width="7" height="6" rx="1.4" stroke="currentColor" strokeWidth="1.9" />
          </svg>
        </button>
      </div>

      <MapMiniMap s={s} view={miniView} onJump={(wx, wy) => commitCamera({ ...cameraRef.current, cx: wx, cy: wy })} />
    </div>
  );
}

/* ------------------------------ mini map -------------------------------- */

function MapMiniMap({
  s,
  view,
  onJump,
}: {
  s: GameState;
  view: { x: number; y: number; w: number; h: number };
  onJump: (worldX: number, worldY: number) => void;
}) {
  const jumpFromEvent = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clampValue((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clampValue((e.clientY - rect.top) / rect.height, 0, 1);
    onJump(nx * WORLD_W, ny * WORLD_H);
  };

  return (
    <div className="mini-map" data-testid="mini-map">
      <svg
        viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Map overview. Click or drag to move the camera."
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture issues; clicking still moves the camera.
          }
          jumpFromEvent(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) jumpFromEvent(e);
        }}
      >
        <image href={TERRAIN_URL} x={0} y={0} width={WORLD_W} height={WORLD_H} opacity={0.9} pointerEvents="none" />
        {ZONES.map((z) => (
          <path
            key={`mini-${z.id}`}
            d={ZONE_FLOOR_PATH[z.id]}
            fill={s.zones.includes(z.id) ? 'rgba(242,162,40,0.10)' : 'rgba(6,22,26,0.66)'}
            pointerEvents="none"
          />
        ))}
        <rect
          x={view.x}
          y={view.y}
          width={view.w}
          height={view.h}
          rx={14}
          fill="rgba(247,241,227,0.10)"
          stroke="#FFE2A8"
          strokeWidth={26}
          pointerEvents="none"
        />
      </svg>
      <span className="mini-map-label">Map</span>
    </div>
  );
}

