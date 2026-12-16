import { useState } from 'react';
import { fmtDuration, fmtRp, fmtSignedMoney } from '../game/data';
import type { OfflineReport } from '../game/types';
import { HelpLineArt } from './graphics';

/* --------------------------------- Help ---------------------------------- */

interface HelpProps {
  firstTime: boolean;
  onClose: () => void;
  onReset: () => void;
}

export function HelpModal({ firstTime, onClose, onReset }: HelpProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className="modal-head">
          <div>
            <span className="modal-eyebrow">{firstTime ? 'Welcome to the floor' : 'How to play'}</span>
            <h2 id="help-title">How the line works</h2>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close help" autoFocus>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="help-hero">
          <p>
            Beltline is a small factory that runs by itself. You choose what to build, where it fits and how to connect
            it. The belts do the rest, even while you are away.
          </p>
          <HelpLineArt />
        </div>

        <ol className="help-steps">
          <li>
            <span className="step-num">1</span>
            <h3>Place machines</h3>
            <p>
              Pick a part in Build, then click free room floor. Each machine has its own footprint, shown in tiles next
              to its recipe. Walls, pillars and locked rooms get in the way.
            </p>
          </li>
          <li>
            <span className="step-num">2</span>
            <h3>Lay belts</h3>
            <p>
              Drag from a machine, or pick Belt line and drag anywhere on free floor, grass yards or service lanes.
              Belts follow your drag and turn at corners. You can stop anywhere, or drag onto another machine to
              connect the end. Click a belt to turn it one quarter. Goods flow smoothly along the belt, one package
              each tick, so add a second belt when a machine needs more input.
            </p>
          </li>
          <li>
            <span className="step-num">3</span>
            <h3>Get paid</h3>
            <p>
              Sellers turn finished goods into cash. Research centers make RP for new product lines. Spend cash on
              upgrades and new rooms, each with its own shape.
            </p>
          </li>
        </ol>

        <div className="help-columns">
          <div>
            <h4>Good to know</h4>
            <ul>
              <li>Each machine shows its recipe and size in Build. It only accepts the goods it needs.</li>
              <li>Use the Select tool and drag empty floor to move the map. Scroll, pinch or use the buttons to zoom. Click the mini map to jump.</li>
              <li>Belts can cross yards and lanes, but walls, pillars and machines block them.</li>
              <li>In Belt line, click a belt once to turn it to the next direction. A belt can stop at any free tile.</li>
              <li>Belts connect to machines only when you draw from a machine or end a belt on a machine. A belt that passes nearby does not connect.</li>
              <li>Ratios matter: four ore buyers keep one iron foundry busy at full speed.</li>
              <li>Use Bulldoze to remove belts. In Bulldoze, click a machine to sell it for half price. The inspector also sells a machine after you confirm.</li>
              <li>If a machine waits for input, check every belt on the way back to the buyer.</li>
              <li>A tick is 0.9 seconds at normal speed. The pause and speed buttons change how fast ticks pass.</li>
              <li>Your factory runs while you are away, for up to four hours at normal speed.</li>
            </ul>
          </div>
          <div>
            <h4>Keyboard</h4>
            <ul className="keys-list">
              <li>
                <span className="keys">
                  <kbd>Space</kbd>
                </span>
                <span>Pause or resume</span>
              </li>
              <li>
                <span className="keys">
                  <kbd>1</kbd>
                  <kbd>2</kbd>
                  <kbd>3</kbd>
                </span>
                <span>Game speed</span>
              </li>
              <li>
                <span className="keys">
                  <kbd>B</kbd>
                </span>
                <span>Belt tool</span>
              </li>
              <li>
                <span className="keys">
                  <kbd>X</kbd>
                </span>
                <span>Bulldoze tool</span>
              </li>
              <li>
                <span className="keys">
                  <kbd>Esc</kbd>
                </span>
                <span>Cancel the current tool</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="modal-foot">
          {confirmReset ? (
            <div className="reset-confirm">
              <span>This erases all progress in this browser.</span>
              <button type="button" className="btn btn-small btn-danger" onClick={onReset} data-testid="reset-confirm">
                Erase everything
              </button>
              <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmReset(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-small btn-ghost reset-link"
              onClick={() => setConfirmReset(true)}
              data-testid="reset-btn"
            >
              Reset factory
            </button>
          )}
          <button type="button" className="btn btn-orange" onClick={onClose}>
            {firstTime ? 'Start building' : 'Back to work'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Offline -------------------------------- */

export function OfflineModal({ report, onClose }: { report: OfflineReport; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal offline-modal" role="dialog" aria-modal="true" aria-labelledby="offline-title">
        <span className="modal-eyebrow">While you were away</span>
        <h2 id="offline-title">The line kept moving.</h2>
        <p className="offline-text">
          {report.capped
            ? 'Your factory ran for the full four-hour offline limit at normal speed.'
            : `Your factory ran for ${fmtDuration(report.seconds)} at normal speed.`}
        </p>
        <div className="offline-gains">
          <div>
            <span>Cash earned</span>
            <strong>{fmtSignedMoney(report.money)}</strong>
          </div>
          <div>
            <span>Research earned</span>
            <strong>+{fmtRp(report.rp)} RP</strong>
          </div>
        </div>
        <button type="button" className="btn btn-orange btn-wide" onClick={onClose} autoFocus>
          Back to the floor
        </button>
      </div>
    </div>
  );
}

/* --------------------------------- Toast --------------------------------- */

export interface ToastData {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'good';
}

export function Toast({ toast }: { toast: ToastData | null }) {
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
      <span className="toast-dot" aria-hidden="true" />
      <span>{toast.text}</span>
    </div>
  );
}
