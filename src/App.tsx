import { useCallback, useEffect, useRef, useState } from 'react';
import FactoryBoard from './components/FactoryBoard';
import type { FocusRequest } from './components/FactoryBoard';
import { HelpModal, OfflineModal, Toast } from './components/Modals';
import type { ToastData } from './components/Modals';
import Palette from './components/Palette';
import SidePanel from './components/SidePanel';
import TopBar from './components/TopBar';
import {
  RESEARCH_BY_ID,
  TICK_SECONDS,
  UPGRADES_BY_ID,
  ZONE_BY_ID,
  fmtMoney,
  getMachineDef,
  upgradeCost,
} from './game/data';
import type { ResearchId, UpgradeId } from './game/data';
import {
  applyRoute,
  buyResearch,
  buyUpgrade,
  buyZone,
  canPlace,
  catchUp,
  clearSave,
  getNextStep,
  isDefUnlocked,
  loadGame,
  newGame,
  placeMachine,
  removeBelt,
  saveGame,
  sellMachine,
  step,
} from './game/sim';
import type { GameState, OfflineReport, RouteCell, SideTab, Tool } from './game/types';

const LEGEND: Array<{ label: string; color: string }> = [
  { label: 'Buyer', color: '#9BBCC7' },
  { label: 'Foundry', color: '#F1E4C8' },
  { label: 'Seller', color: '#F1B84B' },
  { label: 'Research', color: '#9AD3C5' },
];

export default function App() {
  const bootRef = useRef<ReturnType<typeof loadGame> | null>(null);
  if (bootRef.current === null) bootRef.current = loadGame();
  const boot = bootRef.current;
  const gameRef = useRef<GameState>(boot.state);

  const [, setVersion] = useState(0);
  const rerender = useCallback(() => setVersion((v) => v + 1), []);

  const [tool, setTool] = useState<Tool>('select');
  const [armedDefId, setArmedDefId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<SideTab>('floor');
  const [focusZone, setFocusZone] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [firstTimeHelp, setFirstTimeHelp] = useState(!boot.state.tutorialSeen && !boot.hadSave);
  const [helpOpen, setHelpOpen] = useState(!boot.state.tutorialSeen && !boot.hadSave);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(
    boot.offline && boot.offline.seconds >= 30 && (boot.offline.money > 0.5 || boot.offline.rp > 0.5)
      ? boot.offline
      : null,
  );
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((text: string, tone: 'info' | 'warn' | 'good' = 'info') => {
    setToast({ id: Date.now() + Math.random(), text, tone });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  /* ------------------------------ controls ------------------------------ */

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    g.paused = !g.paused;
    saveGame(g);
    rerender();
  }, [rerender]);

  const handleSetSpeed = useCallback(
    (speed: number) => {
      const g = gameRef.current;
      g.speed = speed;
      g.paused = false;
      saveGame(g);
      rerender();
    },
    [rerender],
  );

  const cancelTool = useCallback(() => {
    setTool('select');
    setArmedDefId(null);
  }, []);

  const pickMachine = (defId: string) => {
    if (!isDefUnlocked(gameRef.current, defId)) {
      setSideTab('research');
      return;
    }
    setArmedDefId(defId);
    setTool('build');
    setSelectedId(null);
    setSideTab((prev) => (prev === 'inspect' ? 'floor' : prev));
    setFocusZone(null);
  };

  const pickTool = (next: 'belt' | 'remove') => {
    setArmedDefId(null);
    setSelectedId(null);
    setSideTab((prev) => (prev === 'inspect' ? 'floor' : prev));
    setTool((prev) => (prev === next ? 'select' : next));
  };

  const handleSelect = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) {
      setSideTab('inspect');
    } else {
      setSideTab((prev) => (prev === 'inspect' ? 'floor' : prev));
    }
  }, []);

  const handleNextCta = (cta: SideTab | 'belt') => {
    if (cta === 'belt') {
      setTool('belt');
      setArmedDefId(null);
      setSelectedId(null);
      setSideTab((prev) => (prev === 'inspect' ? 'floor' : prev));
    } else {
      setSideTab(cta);
    }
  };

  /* ------------------------------ game actions -------------------------- */

  const handlePlace = (x: number, y: number) => {
    const g = gameRef.current;
    if (!armedDefId) return;
    const check = canPlace(g, armedDefId, x, y);
    if (!check.ok) {
      notify(check.reason ?? 'That spot is not free.', 'warn');
      return;
    }
    const placed = placeMachine(g, armedDefId, x, y);
    if (!placed) return;
    const def = getMachineDef(armedDefId);
    notify(`${def.name} placed for ${fmtMoney(def.price)}.`, 'good');
    saveGame(g);
    rerender();
  };

  const handleConnect = (sourceId: string, targetId: string, route: RouteCell[]) => {
    const g = gameRef.current;
    if (!applyRoute(g, route)) {
      notify('That path is blocked now. Try again.', 'warn');
      return;
    }
    if (tool === 'build') {
      setTool('select');
      setArmedDefId(null);
    }
    saveGame(g);
    rerender();
  };

  const handlePaintBelts = (cells: RouteCell[]) => {
    const g = gameRef.current;
    if (!applyRoute(g, cells)) {
      notify('That belt spot is blocked now. Try again.', 'warn');
      return;
    }
    saveGame(g);
    rerender();
  };

  const handleRemoveBelt = (key: string) => {
    const g = gameRef.current;
    if (removeBelt(g, key)) {
      saveGame(g);
      rerender();
    }
  };

  const handleSellMachine = (id: string) => {
    const g = gameRef.current;
    const target = g.machines.find((m) => m.id === id);
    if (!target) return;
    const name = getMachineDef(target.defId).name;
    const result = sellMachine(g, id);
    if (!result) return;
    notify(`${name} sold for ${fmtMoney(result.refund)}.`, 'info');
    setSelectedId((prev) => (prev === id ? null : prev));
    setSideTab((prev) => (prev === 'inspect' && selectedId === id ? 'floor' : prev));
    saveGame(g);
    rerender();
  };

  const handleLockedCell = (zoneId: string) => {
    const zone = ZONE_BY_ID[zoneId];
    setFocusZone(zoneId);
    setFocusRequest({ zoneId, nonce: Date.now() + Math.random() });
    setSideTab('floor');
    if (zone) {
      notify(`${zone.name} is locked. Buy it on the Floor panel for ${fmtMoney(zone.price)}.`, 'info');
    }
  };

  const handleShowZone = (zoneId: string) => {
    setFocusZone(zoneId);
    setFocusRequest({ zoneId, nonce: Date.now() + Math.random() });
    setSideTab('floor');
    if (tool !== 'select') {
      setTool('select');
      setArmedDefId(null);
    }
  };

  const handleBuyZone = (id: string) => {
    const g = gameRef.current;
    const zone = ZONE_BY_ID[id];
    if (!zone) return;
    if (!buyZone(g, id)) {
      notify(`Need ${fmtMoney(Math.max(0, zone.price - g.money))} more for ${zone.name}.`, 'warn');
      return;
    }
    notify(`${zone.name} is open. There is room to build.`, 'good');
    setFocusZone(id);
    setFocusRequest({ zoneId: id, nonce: Date.now() + Math.random() });
    saveGame(g);
    rerender();
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const g = gameRef.current;
    const def = UPGRADES_BY_ID[id];
    const level = g.upgrades[id] ?? 0;
    if (!buyUpgrade(g, id)) {
      if (def && level < def.max) {
        notify(`Need ${fmtMoney(Math.max(0, upgradeCost(def, level) - g.money))} more for that upgrade.`, 'warn');
      }
      return;
    }
    notify(`${def.name} is now level ${level + 1}.`, 'good');
    saveGame(g);
    rerender();
  };

  const handleBuyResearch = (id: ResearchId) => {
    const g = gameRef.current;
    const result = buyResearch(g, id);
    if (!result.ok) {
      notify(result.reason ?? 'Not enough research points yet.', 'warn');
      return;
    }
    const node = RESEARCH_BY_ID[id];
    notify(`Researched ${node.name}. New machines are waiting in Build.`, 'good');
    saveGame(g);
    rerender();
  };

  const handleReset = () => {
    clearSave();
    const g = newGame();
    g.tutorialSeen = true;
    gameRef.current = g;
    setSelectedId(null);
    setTool('select');
    setArmedDefId(null);
    setSideTab('floor');
    setFocusZone(null);
    setFocusRequest(null);
    setHelpOpen(false);
    setFirstTimeHelp(false);
    setOfflineReport(null);
    setToast(null);
    saveGame(g);
    rerender();
    notify('Fresh floor. Fresh start.', 'info');
  };

  const closeHelp = () => {
    setHelpOpen(false);
    setFirstTimeHelp(false);
    const g = gameRef.current;
    if (!g.tutorialSeen) {
      g.tutorialSeen = true;
      saveGame(g);
    }
  };

  /* ------------------------------- live loop ---------------------------- */

  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();
    let acc = 0;
    let lastSave = performance.now();
    const tickMs = TICK_SECONDS * 1000;

    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      const g = gameRef.current;
      const dt = Math.min(300, Math.max(0, ts - lastTs));
      lastTs = ts;

      if (document.hidden || g.paused) {
        acc = 0;
        return;
      }

      acc += dt * g.speed;
      let steps = 0;
      while (acc >= tickMs && steps < 15) {
        step(g);
        g.lastSeen = Date.now();
        acc -= tickMs;
        steps += 1;
      }
      if (acc > tickMs * 3) acc = 0;
      if (steps > 0) rerender();

      if (ts - lastSave > 4000) {
        saveGame(g);
        lastSave = ts;
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [rerender]);

  /* --------------------------- tab switching / sleep -------------------- */

  useEffect(() => {
    const onVisibility = () => {
      const g = gameRef.current;
      if (document.hidden) {
        saveGame(g);
        return;
      }
      const report = catchUp(g, Date.now());
      if (report) {
        saveGame(g);
        if (report.seconds >= 30 && (report.money > 0.5 || report.rp > 0.5)) {
          setOfflineReport(report);
        }
        rerender();
      }
    };

    const onPageHide = () => saveGame(gameRef.current);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, [rerender]);

  /* ------------------------------- shortcuts ---------------------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();

      if (e.key === 'Escape') {
        if (offlineReport) {
          setOfflineReport(null);
          return;
        }
        if (helpOpen) {
          closeHelp();
          return;
        }
        if (tool !== 'select') {
          setTool('select');
          setArmedDefId(null);
        }
        return;
      }

      if (helpOpen || offlineReport) return;

      const typing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === ' ' || e.key === 'Enter') {
        // Leave Space and Enter to focused buttons and links.
        if (target?.closest('button, a')) return;
        if (e.key === ' ') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (e.key === '1') {
        handleSetSpeed(1);
      } else if (e.key === '2') {
        handleSetSpeed(2);
      } else if (e.key === '3') {
        handleSetSpeed(3);
      } else if (e.key === 'b' || e.key === 'B') {
        pickTool('belt');
      } else if (e.key === 'x' || e.key === 'X') {
        pickTool('remove');
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* --------------------------------- render ----------------------------- */

  const s = gameRef.current;
  const nextStep = getNextStep(s);
  const somethingRunning = s.machines.some((m) => m.status === 'running');
  const lineLabel = s.paused
    ? 'Shift paused'
    : somethingRunning
      ? 'Line running'
      : s.machines.length > 0
        ? 'Line idle'
        : 'Floor ready';
  const lineClass = s.paused ? 'is-paused' : somethingRunning ? 'is-running' : 'is-idle';

  let hint = 'Drag machine to machine for an auto belt. Pick Belt line to draw belts freely. Drag floor to move.';
  if (tool === 'build' && armedDefId) {
    const placing = getMachineDef(armedDefId);
    hint = `Placing ${placing.name} (${placing.w}×${placing.h}). Click free room floor, or drag from a machine to lay a belt.`;
  } else if (tool === 'remove') {
    hint = 'Bulldoze: click a machine to sell it, or drag across belts.';
  } else if (tool === 'belt') {
    hint = 'Belt line: drag to draw belts. Click a belt to turn it. Drag onto a machine to connect.';
  }

  const beltCount = Object.keys(s.belts).length;

  return (
    <div className="app">
      <TopBar
        s={s}
        onTogglePause={handleTogglePause}
        onSetSpeed={handleSetSpeed}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <main className="workspace">
        <Palette
          s={s}
          tool={tool}
          armedDefId={armedDefId}
          onPickMachine={pickMachine}
          onPickTool={pickTool}
          onOpenResearch={(id) => {
            setSideTab('research');
            setFocusZone(null);
            void id;
          }}
        />

        <section className="stage" aria-label="Factory control desk">
          <div className="stage-bar">
            <span className={`line-chip ${lineClass}`}>
              <i aria-hidden="true" />
              {lineLabel}
            </span>
            <span className="stage-hint">{hint}</span>
            <span className="stage-tick">Tick {String(s.tick).padStart(5, '0')}</span>
          </div>

          <div className="board-wrap">
            <FactoryBoard
              s={s}
              tool={tool}
              selectedId={selectedId}
              previewDefId={tool === 'build' ? armedDefId : null}
              focusZone={focusZone}
              focusRequest={focusRequest}
              onPlace={handlePlace}
              onConnect={handleConnect}
              onPaintBelts={handlePaintBelts}
              onSelect={handleSelect}
              onSellMachine={handleSellMachine}
              onRemoveBelt={handleRemoveBelt}
              onLockedCell={handleLockedCell}
              onHint={notify}
              onCancelTool={cancelTool}
            />
          </div>

          <div className="stage-dock">
            <div className="legend" aria-label="Machine color key">
              {LEGEND.map((item) => (
                <span className="legend-item" key={item.label}>
                  <i style={{ background: item.color }} aria-hidden="true" />
                  {item.label}
                </span>
              ))}
            </div>
            <div className="dock-stats">
              <span>
                <b>{s.machines.length}</b> machines
              </span>
              <span>
                <b>{beltCount}</b> belt tiles
              </span>
            </div>
          </div>
        </section>

        <SidePanel
          s={s}
          tab={sideTab}
          nextStep={nextStep}
          selectedId={selectedId}
          focusZone={focusZone}
          onTabChange={(tab) => {
            setSideTab(tab);
            if (tab !== 'floor') setFocusZone(null);
          }}
          onNextCta={handleNextCta}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyResearch={handleBuyResearch}
          onBuyZone={handleBuyZone}
          onShowZone={handleShowZone}
          onSellSelected={handleSellMachine}
        />
      </main>

      {helpOpen && <HelpModal firstTime={firstTimeHelp} onClose={closeHelp} onReset={handleReset} />}
      {offlineReport && <OfflineModal report={offlineReport} onClose={() => setOfflineReport(null)} />}
      <Toast key={toast?.id} toast={toast} />
    </div>
  );
}
