import { fmtMoney, fmtMoneyRate, fmtRp, fmtRpRate } from '../game/data';
import type { GameState } from '../game/types';
import { BrandMark, IconPause } from './graphics';

interface Props {
  s: GameState;
  onTogglePause: () => void;
  onSetSpeed: (speed: number) => void;
  onOpenHelp: () => void;
}

const SPEEDS = [1, 2, 3];

export default function TopBar({ s, onTogglePause, onSetSpeed, onOpenHelp }: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark size={46} />
        <div className="brand-text">
          <span className="brand-name">Beltline</span>
          <span className="brand-sub">Idle Works</span>
        </div>
      </div>

      <div className={`top-stats${s.paused ? ' is-paused' : ''}`}>
        <div className="top-stat">
          <span className="top-stat-label">Cash</span>
          <strong className="top-stat-value" data-stat="cash">
            {fmtMoney(s.money)}
          </strong>
          <span className={`top-stat-rate${s.emaNet < -0.05 ? ' is-neg' : ''}`} data-stat="cash-rate">
            {s.paused ? 'paused' : fmtMoneyRate(s.emaNet)}
          </span>
        </div>
        <span className="top-stat-divider" aria-hidden="true" />
        <div className="top-stat">
          <span className="top-stat-label">Research</span>
          <strong className="top-stat-value top-stat-rp" data-stat="rp">
            {fmtRp(s.rp)} <small>RP</small>
          </strong>
          <span className="top-stat-rate" data-stat="rp-rate">
            {s.paused ? 'paused' : fmtRpRate(s.emaRp)}
          </span>
        </div>
      </div>

      <div className="top-actions">
        <div className="speed-group" role="group" aria-label="Game speed">
          <button
            type="button"
            className={`speed-btn pause-btn${s.paused ? ' is-active' : ''}`}
            onClick={onTogglePause}
            aria-pressed={s.paused}
            aria-label={s.paused ? 'Resume the line' : 'Pause the line'}
            title={s.paused ? 'Resume (Space)' : 'Pause (Space)'}
            data-testid="pause-btn"
          >
            <IconPause size={15} />
          </button>
          {SPEEDS.map((speed) => {
            const active = !s.paused && s.speed === speed;
            return (
              <button
                key={speed}
                type="button"
                className={`speed-btn${active ? ' is-active' : ''}`}
                onClick={() => onSetSpeed(speed)}
                aria-pressed={active}
                aria-label={`${speed} times speed`}
                title={`${speed}× speed (${speed})`}
                data-testid={`speed-${speed}`}
              >
                {speed}×
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="help-btn"
          onClick={onOpenHelp}
          aria-label="How to play"
          title="How to play"
          data-testid="help-btn"
        >
          ?
        </button>
      </div>
    </header>
  );
}
