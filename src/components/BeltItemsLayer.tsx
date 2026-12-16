import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CELL, MACHINES, TICK_SECONDS } from '../game/data';
import type { Dir, ItemType } from '../game/data';
import { buildOccupancy, keyOf, parseKey } from '../game/sim';
import type { GameState, Item } from '../game/types';
import { ProductGlyph } from './graphics';

const DIR_VEC: Record<Dir, [number, number]> = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
};

const SPAWN_TIME = 0.24;
const EXIT_TIME = TICK_SECONDS * 0.58;
const FADE_OUT_TIME = 0.24;

interface Motion {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  start: number;
  end: number;
}

interface VisualItem {
  uid: number;
  type: ItemType;
  qty: number;
  cellKey: string;
  dir: Dir;
  toMachineId?: string;
  targetX: number;
  targetY: number;
  born: number;
  exit: boolean;
  removeAt: number | null;
  seg: Motion | null;
}

function sampleVisual(v: VisualItem, now: number): { x: number; y: number; scale: number; opacity: number } {
  let x = v.targetX;
  let y = v.targetY;
  if (v.seg) {
    const seg = v.seg;
    if (now <= seg.start) {
      x = seg.fromX;
      y = seg.fromY;
    } else if (now < seg.end) {
      const t = (now - seg.start) / Math.max(0.0001, seg.end - seg.start);
      x = seg.fromX + (seg.toX - seg.fromX) * t;
      y = seg.fromY + (seg.toY - seg.fromY) * t;
    } else {
      x = seg.toX;
      y = seg.toY;
    }
  }

  let scale = 1;
  let opacity = 1;
  if (v.exit) {
    if (v.seg) {
      const span = Math.max(0.0001, v.seg.end - v.seg.start);
      const t = Math.max(0, Math.min(1, (now - v.seg.start) / span));
      opacity = 1 - t * t;
      scale = 1 - 0.22 * t;
    } else {
      opacity = 0;
    }
  } else {
    const age = now - v.born;
    if (age < SPAWN_TIME) {
      const t = Math.max(0, age / SPAWN_TIME);
      const e = 1 - Math.pow(1 - t, 3);
      scale = 0.66 + 0.34 * e;
      opacity = 0.2 + 0.8 * e;
    }
  }
  return { x, y, scale, opacity };
}

interface LogicalItem {
  item: Item;
  x: number;
  y: number;
  cellKey: string;
  dir: Dir;
  toMachineId?: string;
}

/**
 * Belt goods are stored on tiles for the simulation, then drawn here with
 * continuous motion. Each tick starts a new glide from the item's current
 * drawn position to its new tile, so packages flow across tile seams and turns
 * instead of jumping cell by cell. Delivered goods glide into the machine port,
 * and new goods pop onto the first belt tile.
 */
export default function BeltItemsLayer({ s }: { s: GameState }) {
  const visualsRef = useRef<Map<number, VisualItem>>(new Map());
  const itemElsRef = useRef<Map<number, SVGGElement>>(new Map());
  const clockRef = useRef(0);
  const stateRef = useRef(s);
  const [, setVersion] = useState(0);
  stateRef.current = s;

  const applyVisuals = (now: number) => {
    for (const [uid, v] of visualsRef.current) {
      const el = itemElsRef.current.get(uid);
      if (!el) continue;
      const pos = sampleVisual(v, now);
      el.setAttribute('transform', `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)}) scale(${pos.scale.toFixed(3)})`);
      el.setAttribute('opacity', pos.opacity.toFixed(3));
    }
  };

  useLayoutEffect(() => {
    const now = clockRef.current;
    const old = visualsRef.current;
    const next = new Map<number, VisualItem>();

    // Exiting ghosts keep playing until their short fade completes.
    for (const [uid, v] of old) {
      if (v.exit) next.set(uid, v);
    }

    const logical = new Map<number, LogicalItem>();
    for (const [key, belt] of Object.entries(s.belts)) {
      if (!belt.item) continue;
      const [cx, cy] = parseKey(key);
      logical.set(belt.item.uid, {
        item: belt.item,
        x: cx * CELL + CELL / 2,
        y: cy * CELL + CELL / 2,
        cellKey: key,
        dir: belt.dir,
        toMachineId: belt.toMachineId,
      });
    }

    const occ = buildOccupancy(s.machines);
    for (const [uid, l] of logical) {
      const prev = old.get(uid);
      if (prev && !prev.exit) {
        if (prev.cellKey === l.cellKey) {
          // Same tile: let any in-flight glide finish, and keep direction fresh.
          next.set(uid, {
            ...prev,
            type: l.item.type,
            qty: l.item.qty,
            dir: l.dir,
            toMachineId: l.toMachineId,
            targetX: l.x,
            targetY: l.y,
          });
        } else {
          const cur = sampleVisual(prev, now);
          next.set(uid, {
            uid,
            type: l.item.type,
            qty: l.item.qty,
            cellKey: l.cellKey,
            dir: l.dir,
            toMachineId: l.toMachineId,
            targetX: l.x,
            targetY: l.y,
            born: prev.born,
            exit: false,
            removeAt: null,
            seg: {
              fromX: cur.x,
              fromY: cur.y,
              toX: l.x,
              toY: l.y,
              start: now,
              end: now + TICK_SECONDS,
            },
          });
        }
      } else {
        next.set(uid, {
          uid,
          type: l.item.type,
          qty: l.item.qty,
          cellKey: l.cellKey,
          dir: l.dir,
          toMachineId: l.toMachineId,
          targetX: l.x,
          targetY: l.y,
          born: now,
          exit: false,
          removeAt: null,
          seg: null,
        });
      }
    }

    // Old goods that vanished from the belts either entered a machine or were removed.
    for (const [uid, prev] of old) {
      if (prev.exit || logical.has(uid)) continue;
      const cur = sampleVisual(prev, now);
      const [cx, cy] = parseKey(prev.cellKey);
      const [dx, dy] = DIR_VEC[prev.dir];
      const mach = occ.get(keyOf(cx + dx, cy + dy));
      const inputTypes = mach ? MACHINES[mach.defId]?.inputs : undefined;
      const accepted = !!mach && prev.toMachineId === mach.id && !!inputTypes && prev.type in inputTypes;
      if (accepted) {
        const portX = prev.targetX + dx * (CELL / 2);
        const portY = prev.targetY + dy * (CELL / 2);
        const end = now + EXIT_TIME;
        next.set(uid, {
          ...prev,
          exit: true,
          removeAt: end + 0.02,
          seg: { fromX: cur.x, fromY: cur.y, toX: portX, toY: portY, start: now, end },
        });
      } else if (!s.paused) {
        const end = now + FADE_OUT_TIME;
        next.set(uid, {
          ...prev,
          exit: true,
          removeAt: end + 0.02,
          seg: { fromX: cur.x, fromY: cur.y, toX: cur.x, toY: cur.y, start: now, end },
        });
      }
    }

    for (const [uid, v] of [...next]) {
      if (v.exit && v.removeAt !== null && v.removeAt <= now) next.delete(uid);
    }

    let changed = next.size !== old.size;
    if (!changed) {
      for (const [uid, v] of next) {
        const prev = old.get(uid);
        if (!prev || prev.type !== v.type) {
          changed = true;
          break;
        }
      }
    }
    visualsRef.current = next;
    if (changed) setVersion((v) => v + 1);
  }, [s.belts, s.machines]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.12, Math.max(0, (ts - last) / 1000));
      last = ts;
      const g = stateRef.current;
      if (!g.paused && !document.hidden) {
        clockRef.current += dt * Math.max(1, g.speed);
      }
      const now = clockRef.current;
      let removed = false;
      for (const [uid, v] of visualsRef.current) {
        if (v.exit && v.removeAt !== null && v.removeAt <= now) {
          visualsRef.current.delete(uid);
          removed = true;
        }
      }
      if (removed) setVersion((v) => v + 1);
      applyVisuals(now);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Newly mounted <g> elements get their first transform right after commit.
  useLayoutEffect(() => {
    applyVisuals(clockRef.current);
  });

  const items = [...visualsRef.current.values()];
  return (
    <g className="belt-items" pointerEvents="none">
      {items.map((v) => {
        const pos = sampleVisual(v, clockRef.current);
        const size = v.type === 'rocket' ? 46 : v.type === 'oil' ? 37 : 42;
        return (
          <g
            key={`item-${v.uid}`}
            ref={(el) => {
              if (el) itemElsRef.current.set(v.uid, el);
              else itemElsRef.current.delete(v.uid);
            }}
            data-uid={v.uid}
            className={`belt-item${v.exit ? ' is-exit' : ''}`}
            transform={`translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)}) scale(${pos.scale.toFixed(3)})`}
            opacity={pos.opacity}
          >
            <ellipse cx="2" cy="8" rx="15" ry="5.5" fill="#06171A" opacity={0.36} />
            <ProductGlyph type={v.type} x={-size / 2} y={-size / 2 - 1} size={size} />
          </g>
        );
      })}
    </g>
  );
}
