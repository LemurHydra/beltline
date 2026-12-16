import {
  ITEMS,
  MACHINE_LIST,
  RESEARCH_BY_ID,
  TIERS,
  fmtMoney,
  recipeLine,
} from '../game/data';
import type { ItemType, MachineDef, ResearchId, TierInfo } from '../game/data';
import type { GameState, Tool } from '../game/types';
import {
  IconBelt,
  IconBulldozer,
  IconCheck,
  IconLock,
  MachineThumb,
} from './graphics';

interface Props {
  s: GameState;
  tool: Tool;
  armedDefId: string | null;
  onPickMachine: (defId: string) => void;
  onPickTool: (tool: 'belt' | 'remove') => void;
  onOpenResearch: (id: ResearchId) => void;
}

function PartCard({
  def,
  active,
  poor,
  onPick,
}: {
  def: MachineDef;
  active: boolean;
  poor: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={`part-card${active ? ' is-active' : ''}${poor ? ' is-poor' : ''}`}
      onClick={onPick}
      aria-pressed={active}
      title={def.desc}
      data-part={def.id}
    >
      <span className={`part-thumb kind-${def.kind}`}>
        <MachineThumb defId={def.id} size={50} />
      </span>
      <span className="part-text">
        <span className="part-name">{def.name}</span>
        <span className="part-meta">
          <b className="part-size">
            {def.w}×{def.h}
          </b>{' '}
          {recipeLine(def)}
        </span>
      </span>
      <span className="part-price">{fmtMoney(def.price)}</span>
    </button>
  );
}

function TierHeading({ tier, showBlurb = false }: { tier: TierInfo; showBlurb?: boolean }) {
  return (
    <div className="tier-head">
      <span className="tier-dot" style={{ background: tier.accent }} aria-hidden="true" />
      <span className="tier-name">{tier.name}</span>
      {showBlurb && <span className="tier-blurb">{tier.blurb}</span>}
    </div>
  );
}

export default function Palette({
  s,
  tool,
  armedDefId,
  onPickMachine,
  onPickTool,
  onOpenResearch,
}: Props) {
  return (
    <aside className="panel palette" aria-label="Build panel">
      <div className="palette-head">
        <div>
          <h2>Build</h2>
          <p>Pick a part, then click free room floor.</p>
        </div>
      </div>

      <div className="tool-grid" role="group" aria-label="Floor tools">
        <button
          type="button"
          className={`tool-btn${tool === 'belt' ? ' is-active' : ''}`}
          onClick={() => onPickTool('belt')}
          aria-pressed={tool === 'belt'}
          title="Belt line. Drag anywhere to draw belts freely on floor, yard and lane tiles. Press a machine to draw from it. Click a belt to turn it. Drag onto a machine to connect. Belts do not connect to nearby machines on their own."
          data-testid="tool-belt"
        >
          <span className="tool-icon">
            <IconBelt size={22} />
          </span>
          <span className="tool-name">Belt line</span>
          <span className="tool-note">Draw anywhere. Click to turn.</span>
        </button>
        <button
          type="button"
          className={`tool-btn${tool === 'remove' ? ' is-active' : ''}`}
          onClick={() => onPickTool('remove')}
          aria-pressed={tool === 'remove'}
          title="Bulldoze. Click a machine to sell it for half price, or drag across belts to remove them. Right-click never deletes."
          data-testid="tool-remove"
        >
          <span className="tool-icon">
            <IconBulldozer size={22} />
          </span>
          <span className="tool-name">Bulldoze</span>
          <span className="tool-note">Remove belts or sell machines.</span>
        </button>
      </div>

      <div className="palette-scroll">
        {TIERS.map((tier) => {
          const unlocked = !tier.research || s.unlocked.includes(tier.research);
          if (!unlocked && tier.research) {
            const node = RESEARCH_BY_ID[tier.research];
            return (
              <button
                key={tier.id}
                type="button"
                className="tier-locked"
                onClick={() => onOpenResearch(tier.research as ResearchId)}
                title={`Open research to unlock ${tier.name}`}
                data-tier-locked={tier.id}
              >
                <span className="tier-lock-icon">
                  <IconLock size={15} />
                </span>
                <span className="tier-lock-text">
                  <strong>{tier.name}</strong>
                  <small>
                    Needs {node.name} <b>{node.cost} RP</b>
                  </small>
                </span>
              </button>
            );
          }

          const defs = MACHINE_LIST.filter((d) => d.tier === tier.id);
          return (
            <section className="tier-section" key={tier.id} aria-label={tier.name}>
              <TierHeading tier={tier} showBlurb={tier.id === 'iron'} />
              <div className="part-list">
                {defs.map((def) => (
                  <PartCard
                    key={def.id}
                    def={def}
                    active={tool === 'build' && armedDefId === def.id}
                    poor={s.money + 1e-6 < def.price}
                    onPick={() => onPickMachine(def.id)}
                  />
                ))}
              </div>
            </section>
          );
        })}

        <div className="palette-end">
          <IconCheck size={14} />
          <span>Every machine has its own footprint. Fit them around walls and pillars, then ship goods to the seller.</span>
        </div>
      </div>

      <div className="palette-foot">
        <span>
          Select tool: drag floor to move. Scroll to zoom. <kbd>B</kbd> belts, <kbd>Space</kbd> pause.
        </span>
      </div>
    </aside>
  );
}
