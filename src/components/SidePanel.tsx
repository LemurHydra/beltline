import { useState } from 'react';
import {
  ITEMS,
  RESEARCH,
  UPGRADE_LIST,
  ZONES,
  fmtMoney,
  fmtQty,
  fmtRp,
  fmtRpRate,
  getMachineDef,
  upgradeCost,
} from '../game/data';
import { availableResearch, upgradeReady } from '../game/sim';
import type { ItemType, MachineKind, ResearchId, UpgradeId } from '../game/data';
import type { GameState, MachineStatus, NextStep, SideTab } from '../game/types';
import {
  IconArrow,
  IconCheck,
  IconCoin,
  IconExpand,
  IconFlask,
  IconGear,
  IconLock,
  MachineKindDot,
  MachineThumb,
  ProductGlyph,
} from './graphics';

interface Props {
  s: GameState;
  tab: SideTab;
  nextStep: NextStep;
  selectedId: string | null;
  focusZone: string | null;
  onTabChange: (tab: SideTab) => void;
  onNextCta: (cta: SideTab | 'belt') => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyResearch: (id: ResearchId) => void;
  onBuyZone: (id: string) => void;
  onShowZone: (id: string) => void;
  onSellSelected: (id: string) => void;
  onClearSelected: () => void;
}

const TABS: Array<{ id: SideTab; label: string }> = [
  { id: 'floor', label: 'Floor' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'research', label: 'Research' },
  { id: 'inspect', label: 'Inspect' },
];

const KIND_LABEL: Record<MachineKind, string> = {
  buyer: 'Buyer',
  foundry: 'Foundry',
  seller: 'Seller',
  research: 'Research',
};

const STATUS_INFO: Record<MachineStatus, { label: string; help: string }> = {
  running: {
    label: 'Running',
    help: 'This machine is working through its cycle.',
  },
  starved: {
    label: 'Waiting for input',
    help: 'It needs goods it is not getting. Check which belts feed it, and whether their machines are running.',
  },
  blocked: {
    label: 'Output is full',
    help: 'Finished goods are piling up. Check the belt leaving this machine or the machine that takes its goods.',
  },
  nofunds: {
    label: 'Paused — low cash',
    help: 'Cash is too low to pay for the next cycle. Let a seller refill the till, then this machine starts again.',
  },
  idle: {
    label: 'Idle',
    help: 'It is placed and waiting for its next cycle.',
  },
};

function multText(step: number, level: number): string {
  return `×${Number((1 + step * level).toFixed(2))}`;
}

function RecipeBox({ defId }: { defId: string }) {
  const def = getMachineDef(defId);
  const inputs = Object.entries(def.inputs ?? {}) as Array<[ItemType, number]>;
  const outputs = Object.entries(def.outputs ?? {}) as Array<[ItemType, number]>;
  return (
    <div className="recipe-box">
      <div className="recipe-box-head">
        <span>Recipe</span>
        <small>{def.cycle === 1 ? '1 tick per cycle' : `${def.cycle} ticks per cycle`}</small>
      </div>
      <div className="recipe-row">
        {inputs.length > 0 && (
          <div className="recipe-side">
            <span className="recipe-side-label">Takes</span>
            <div className="pills">
              {inputs.map(([type, qty]) => (
                <span className="item-pill" key={type}>
                  <ProductGlyph type={type} size={18} />
                  <span>
                    {qty} {ITEMS[type].short}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
        {inputs.length > 0 && (
          <span className="recipe-arrow" aria-hidden="true">
            <IconArrow size={16} />
          </span>
        )}
        <div className="recipe-side">
          <span className="recipe-side-label">{def.kind === 'seller' ? 'Pays' : def.kind === 'research' ? 'Makes' : 'Makes'}</span>
          <div className="pills">
            {def.kind === 'research' ? (
              <span className="item-pill rp-pill">
                <IconFlask size={18} />
                <span>+{def.rp ?? 1} RP</span>
              </span>
            ) : def.kind === 'seller' ? (
              <span className="item-pill cash-pill">
                <IconCoin size={18} />
                <span>{fmtMoney(def.sellPrice ?? 0)}</span>
              </span>
            ) : (
              outputs.map(([type, qty]) => (
                <span className="item-pill" key={type}>
                  <ProductGlyph type={type} size={18} />
                  <span>
                    {qty} {ITEMS[type].short}
                  </span>
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FloorTab({
  s,
  nextStep,
  focusZone,
  onNextCta,
  onBuyZone,
  onShowZone,
}: Pick<Props, 's' | 'nextStep' | 'focusZone' | 'onNextCta' | 'onBuyZone' | 'onShowZone'>) {
  return (
    <>
      <div className="pane-heading">
        <h2>Floor plan</h2>
        <p>Ten rooms with their own walls and pillars. Open more rooms for space, then find a layout that fits.</p>
      </div>

      <div className="next-card" data-testid="next-step">
        <span className="next-label">Next step</span>
        <h3>{nextStep.title}</h3>
        <p>{nextStep.text}</p>
        {nextStep.cta && nextStep.cta !== 'floor' && nextStep.ctaLabel && (
          <button type="button" className="btn btn-small btn-dark" onClick={() => onNextCta(nextStep.cta as SideTab | 'belt')}>
            {nextStep.ctaLabel}
          </button>
        )}
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Total earned</span>
          <strong>{fmtMoney(s.totalEarned)}</strong>
        </div>
        <div className="stat-card">
          <span>Rockets launched</span>
          <strong>{Math.floor(s.rocketsShipped).toLocaleString('en-US')}</strong>
        </div>
        <div className="stat-card">
          <span>Machines placed</span>
          <strong>{s.machines.length}</strong>
        </div>
        <div className="stat-card">
          <span>Belt tiles</span>
          <strong>{Object.keys(s.belts).length}</strong>
        </div>
      </div>

      <div className="section-title">
        <h3>Rooms</h3>
        <span>
          {s.zones.length} of {ZONES.length} open
        </span>
      </div>

      <div className="room-list">
        {ZONES.map((zone) => {
          const owned = s.zones.includes(zone.id);
          const affordable = s.money + 1e-6 >= zone.price;
          const short = Math.max(0, zone.price - s.money);
          return (
            <div
              key={zone.id}
              className={`room-row${owned ? ' is-owned' : ''}${focusZone === zone.id ? ' is-focus' : ''}`}
              data-zone={zone.id}
              title={`${zone.name}: ${zone.floorTiles} floor tiles. ${zone.note}.`}
            >
              <span className="room-id" aria-hidden="true">
                {zone.id}
              </span>
              <div className="room-info">
                <strong>{zone.name}</strong>
                <small>
                  <b>{zone.floorTiles} tiles</b> · {zone.note}
                </small>
              </div>
              <div className="room-actions">
                <button
                  type="button"
                  className="btn btn-small btn-ghost room-show"
                  onClick={() => onShowZone(zone.id)}
                  title={`Show ${zone.name} on the map`}
                  aria-label={`Show ${zone.name} on the map`}
                  data-testid={`show-zone-${zone.id}`}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="5.6" stroke="currentColor" strokeWidth="2.2" />
                    <path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </button>
                {owned ? (
                  <span className="bay-open">
                    <IconCheck size={13} /> Open
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-small btn-buy"
                    disabled={!affordable}
                    onClick={() => onBuyZone(zone.id)}
                    title={affordable ? `Open ${zone.name} for ${fmtMoney(zone.price)}` : `Need ${fmtMoney(short)} more`}
                    data-testid={`buy-zone-${zone.id}`}
                  >
                    <IconExpand size={14} />
                    {fmtMoney(zone.price)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="fine-note">
        Progress saves in this browser. Your factory keeps running while you are away, for up to four hours.
      </p>
    </>
  );
}

function UpgradesTab({ s, onBuyUpgrade }: Pick<Props, 's' | 'onBuyUpgrade'>) {
  const icons = {
    foundry: <IconGear size={26} />,
    market: <IconCoin size={26} />,
    lab: <IconFlask size={26} />,
  } as const;
  return (
    <>
      <div className="pane-heading">
        <h2>Upgrades</h2>
        <p>Permanent boosts for the whole floor. Buy them once and they work forever.</p>
      </div>
      <div className="upgrade-list">
        {UPGRADE_LIST.map((def) => {
          const level = s.upgrades[def.id] ?? 0;
          const maxed = level >= def.max;
          const cost = upgradeCost(def, level);
          const affordable = s.money + 1e-6 >= cost;
          return (
            <div className="upgrade-card" key={def.id} data-upgrade={def.id}>
              <div className="upgrade-top">
                <span className={`upgrade-icon kind-${def.id}`}>{icons[def.id]}</span>
                <div className="upgrade-title">
                  <h3>{def.name}</h3>
                  <span>{def.effect}</span>
                </div>
                <span className="upgrade-level">
                  Lv {level}/{def.max}
                </span>
              </div>
              <p>{def.blurb}</p>
              <div className="pips" aria-label={`Level ${level} of ${def.max}`}>
                {Array.from({ length: def.max }, (_, i) => (
                  <i key={i} className={i < level ? 'is-on' : ''} />
                ))}
              </div>
              <div className="upgrade-foot">
                <span className="upgrade-now">
                  {level === 0 ? 'No bonus yet' : `Now ${multText(def.step, level)}`}
                  {!maxed ? ` → next ${multText(def.step, level + 1)}` : ' · top level'}
                </span>
                {maxed ? (
                  <span className="maxed-tag">
                    <IconCheck size={13} /> Maxed
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-small btn-orange"
                    disabled={!affordable}
                    onClick={() => onBuyUpgrade(def.id)}
                    title={affordable ? `Buy level ${level + 1}` : `Need ${fmtMoney(cost - s.money)} more`}
                    data-testid={`upgrade-${def.id}`}
                  >
                    Upgrade {fmtMoney(cost)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="fine-note">Upgrades affect every machine on the floor, including ones you build later.</p>
    </>
  );
}

function ResearchTab({ s, onBuyResearch }: Pick<Props, 's' | 'onBuyResearch'>) {
  return (
    <>
      <div className="pane-heading">
        <h2>Research</h2>
        <p>Research centers turn time into points. Spend points here to open new product lines.</p>
      </div>

      <div className="rp-banner">
        <div>
          <span className="rp-banner-label">Research points</span>
          <strong>
            {fmtRp(s.rp)} <small>RP</small>
          </strong>
        </div>
        <span className="rp-banner-rate">{s.paused ? 'paused' : fmtRpRate(s.emaRp)}</span>
      </div>

      <div className="research-list">
        {RESEARCH.map((node, index) => {
          const done = s.unlocked.includes(node.id);
          const prevDone = index === 0 || s.unlocked.includes(RESEARCH[index - 1].id);
          const active = !done && prevDone;
          const canAfford = s.rp + 1e-6 >= node.cost;
          const progress = Math.min(100, (s.rp / node.cost) * 100);
          return (
            <div
              key={node.id}
              className={`research-node${done ? ' is-done' : ''}${active ? ' is-active' : ''}${!done && !prevDone ? ' is-locked' : ''}`}
              data-research={node.id}
            >
              <div className="research-rail" aria-hidden="true">
                <span className="research-dot">
                  {done ? <IconCheck size={14} /> : active ? index + 1 : <IconLock size={12} />}
                </span>
              </div>
              <div className="research-card">
                <div className="research-top">
                  <h3>{node.name}</h3>
                  {done && <span className="done-tag">Done</span>}
                </div>
                <p>{node.blurb}</p>
                {active && canAfford && (
                  <button
                    type="button"
                    className="btn btn-small btn-orange"
                    onClick={() => onBuyResearch(node.id)}
                    data-testid={`research-${node.id}`}
                  >
                    Research for {fmtRp(node.cost)} RP
                  </button>
                )}
                {active && !canAfford && (
                  <div className="research-progress">
                    <div className="bar">
                      <i style={{ width: `${progress}%` }} />
                    </div>
                    <span>
                      {fmtRp(s.rp)} / {fmtRp(node.cost)} RP
                    </span>
                  </div>
                )}
                {!done && !prevDone && (
                  <span className="locked-note">Needs {RESEARCH[index - 1].name}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="fine-note">
        Each research center costs $8 a tick to run. It pauses on its own when cash runs low. Lab efficiency makes
        every center produce more RP.
      </p>
    </>
  );
}

function InspectTab({
  s,
  selectedId,
  onSellSelected,
  onClearSelected,
  onTabChange,
}: Pick<Props, 's' | 'selectedId' | 'onSellSelected' | 'onClearSelected' | 'onTabChange'>) {
  const [confirmSellId, setConfirmSellId] = useState<string | null>(null);
  const machine = selectedId ? s.machines.find((m) => m.id === selectedId) : undefined;
  if (!machine) {
    return (
      <>
        <div className="pane-heading">
          <h2>Inspector</h2>
          <p>Look closely at one machine.</p>
        </div>
        <div className="inspect-empty">
          <div className="empty-art">
            <MachineThumb defId="iron-foundry" size={96} />
          </div>
          <strong>Nothing selected</strong>
          <p>Click a machine on the floor to see its recipe, live status and totals.</p>
          <button type="button" className="btn btn-small btn-dark" onClick={() => onTabChange('floor')}>
            Back to the floor plan
          </button>
        </div>
      </>
    );
  }

  const def = getMachineDef(machine.defId);
  const status = STATUS_INFO[machine.status];
  const refund = Math.floor(def.price * 0.5);
  const confirmingSell = confirmSellId === machine.id;
  const outType = Object.keys(def.outputs ?? {})[0] as ItemType | undefined;

  const stats: Array<[string, string]> = [];
  if (def.buyCost) stats.push(['Supplier cost', `${fmtMoney(def.buyCost)} per cycle`]);
  if (def.upkeep) stats.push(['Upkeep', `${fmtMoney(def.upkeep)} per tick`]);
  stats.push(['Cycles finished', machine.cycles.toLocaleString('en-US')]);
  if (def.kind === 'research') {
    stats.push(['Research made', `${fmtRp(machine.totalRp)} RP`]);
  } else if (def.kind === 'seller') {
    stats.push(['Total sold', fmtMoney(machine.totalSold)]);
  } else if (outType) {
    stats.push(['Total made', `${fmtQty(Math.round(machine.totalMade * 10) / 10)} ${ITEMS[outType].name.toLowerCase()}`]);
  }
  if (machine.totalSpent > 0.005) stats.push(['Running costs paid', fmtMoney(machine.totalSpent)]);

  return (
    <div data-testid="inspect-panel">
      <div className="inspect-head">
        <div className={`inspect-thumb kind-${def.kind}`}>
          <MachineThumb defId={machine.defId} size={82} animate status={machine.status} />
        </div>
        <div className="inspect-title">
          <span className="inspect-kind">
            <MachineKindDot kind={def.kind} /> {KIND_LABEL[def.kind]}
          </span>
          <h2>{def.name}</h2>
          <span className={`status-pill status-${machine.status}`}>
            <i aria-hidden="true" /> {status.label}
          </span>
        </div>
        <button
          type="button"
          className="inspect-close"
          onClick={onClearSelected}
          aria-label="Close inspector and clear selection"
          title="Clear selection"
          data-testid="clear-selection"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <p className="inspect-desc">{def.desc}</p>
      <p className={`inspect-help status-help-${machine.status}`}>{status.help}</p>

      <RecipeBox defId={machine.defId} />

      <div className="inspect-stats">
        {stats.map(([label, value]) => (
          <div className="inspect-stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {confirmingSell ? (
        <div className="reset-confirm sell-confirm" data-testid="sell-confirm-box">
          <span>This sells the machine for half price. This cannot be undone.</span>
          <button
            type="button"
            className="btn btn-small btn-danger"
            onClick={() => {
              setConfirmSellId(null);
              onSellSelected(machine.id);
            }}
            data-testid="sell-machine-confirm"
          >
            Yes, sell for {fmtMoney(refund)}
          </button>
          <button
            type="button"
            className="btn btn-small btn-ghost"
            onClick={() => setConfirmSellId(null)}
            data-testid="sell-machine-cancel"
          >
            Keep it
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-danger btn-wide"
          onClick={() => setConfirmSellId(machine.id)}
          data-testid="sell-machine"
        >
          Sell machine for {fmtMoney(refund)}
        </button>
      )}
      <p className="fine-note">Selling frees the tiles and pays half the machine price. Belts stay where they are.</p>
    </div>
  );
}

export default function SidePanel({
  s,
  tab,
  nextStep,
  selectedId,
  focusZone,
  onTabChange,
  onNextCta,
  onBuyUpgrade,
  onBuyResearch,
  onBuyZone,
  onShowZone,
  onSellSelected,
  onClearSelected,
}: Props) {
  const rpReady = availableResearch(s) !== null;
  const upReady = upgradeReady(s);
  return (
    <aside className="panel side-panel" aria-label="Factory details">
      <div className="tabs" role="tablist" aria-label="Factory panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' is-active' : ''}`}
            onClick={() => onTabChange(t.id)}
            data-tab={t.id}
          >
            {t.label}
            {t.id === 'research' && rpReady && tab !== 'research' && <span className="tab-dot" aria-label="research ready" />}
            {t.id === 'upgrades' && upReady && tab !== 'upgrades' && <span className="tab-dot" aria-label="upgrade ready" />}
          </button>
        ))}
      </div>
      <div className="side-scroll" role="tabpanel">
        {tab === 'floor' && (
          <FloorTab
            s={s}
            nextStep={nextStep}
            focusZone={focusZone}
            onNextCta={onNextCta}
            onBuyZone={onBuyZone}
            onShowZone={onShowZone}
          />
        )}
        {tab === 'upgrades' && <UpgradesTab s={s} onBuyUpgrade={onBuyUpgrade} />}
        {tab === 'research' && <ResearchTab s={s} onBuyResearch={onBuyResearch} />}
        {tab === 'inspect' && (
          <InspectTab
            s={s}
            selectedId={selectedId}
            onSellSelected={onSellSelected}
            onClearSelected={onClearSelected}
            onTabChange={onTabChange}
          />
        )}
      </div>
    </aside>
  );
}
