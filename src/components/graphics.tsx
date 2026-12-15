import type { ReactNode } from 'react';
import { ITEMS, ZONES, ZONE_BY_ID, getMachineDef } from '../game/data';
import type { ItemType, MachineKind } from '../game/data';
import type { MachineStatus } from '../game/types';

/* --------------------------------- icons --------------------------------- */

const INK = '#0D2326';
const CREAM = '#F7F1E3';
const ORANGE = '#F26A2E';
const YELLOW = '#F2C14E';
const MINT = '#6CC5B0';
const STEEL = '#7CA6C4';

function glyphArt(type: ItemType): ReactNode {
  const stroke = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (type) {
    case 'ore':
      return (
        <g {...stroke}>
          <path d="M1.6 18.8 3.6 11.6l4.4-3.4 4.8 2.8.8 4.2-2.6 3.8-5.2.6z" fill="#B96A3A" />
          <path d="M3.6 11.6 8 8.2l4.8 2.8-4.6 3z" fill="#E0A06A" stroke="none" />
          <path d="M6.4 14.4l2.2 2.4M10.4 11.2l1.6 2.2" fill="none" stroke="#6F3E25" strokeWidth="1.15" />
          <path d="M10.6 18.6 12.6 10l5.4-1.8 4 3.2.6 4.2-2.8 3.4-5.2 1z" fill="#8F5436" />
          <path d="M12.6 10l5.4-1.8 4 3.2-6 1.8z" fill="#C98756" stroke="none" />
          <path d="M14.6 14.2l2 2.2M17.8 17l2.2-1" fill="none" stroke="#5B3422" strokeWidth="1.15" />
          <path d="M17.8 20.6l1-3.4 3.2-.6 1.2 2.2-1.4 2.2-2.8.6z" fill="#D3925B" />
          <path d="M18.8 17.2l3.2-.6 1.2 2.2-3 .6z" fill="#F0BE98" stroke="none" />
          <path d="M4.8 17.4l1.8.2M13.2 17.2l1.4.6" fill="none" stroke="#F2C79E" strokeWidth="1" />
        </g>
      );
    case 'coal':
      return (
        <g {...stroke}>
          <path d="M3 18l2.8-6.6 6 1.8L10.5 19z" fill="#3B4F58" />
          <path d="M10 19l2.7-9 6.8 2.8-.6 6.2z" fill="#22343A" />
          <path d="M6 14l2.5-1.4M14 13.5l2.8 1" fill="none" stroke="#7D949E" strokeWidth="1.3" />
        </g>
      );
    case 'oil':
      return (
        <g {...stroke}>
          <path d="M12 2.6c-2.6 4-6.6 7.7-6.6 11.5a6.6 6.6 0 0 0 13.2 0c0-3.8-4-7.5-6.6-11.5z" fill="#2F9AA3" />
          <path d="M9 14.2c0 1.9 1.3 3.2 3 3.4" fill="none" stroke="#C8F3F3" strokeWidth="1.6" />
        </g>
      );
    case 'silicon':
      return (
        <g {...stroke}>
          <path d="M7 21 4.5 10l4 1.7L10.8 4l3.2 8.2L17.2 6l2.3 15z" fill="#7CA6C4" />
          <path d="M10.8 4v17M7 21l3.8-8.8L17.2 6" fill="none" stroke="#D5E8F5" strokeWidth="1.2" />
        </g>
      );
    case 'aluminium':
      return (
        <g {...stroke}>
          <path d="M3 17.2h18l-2.6 3.3H5.6z" fill="#9BAEB5" />
          <path d="M5.6 11.2h12.8l2.6 6H3z" fill="#D7DFE2" />
          <path d="M8 14.2h8" fill="none" stroke="#F5F8F9" strokeWidth="1.5" />
        </g>
      );
    case 'fuel':
      return (
        <g {...stroke}>
          <rect x="5.5" y="7" width="12.5" height="14" rx="2.4" fill={ORANGE} />
          <path d="M7.5 7V3.8h4.6V7M17 7l2-3h3l-1.6 5z" fill="#C94F1D" />
          <path d="M12 10.5s-2.6 3-2.6 4.9a2.6 2.6 0 0 0 5.2 0c0-1.9-2.6-4.9-2.6-4.9z" fill={CREAM} stroke="none" />
        </g>
      );
    case 'iron':
      return (
        <g {...stroke}>
          <path d="M3 16.8h18l-2.2 3.4H5.2z" fill="#6E8590" />
          <path d="M5.6 10.6h12.8l2.6 6.2H3z" fill="#B7C7CD" />
          <path d="M7.8 13.6h8.4" fill="none" stroke="#E9F1F3" strokeWidth="1.5" />
        </g>
      );
    case 'steel':
      return (
        <g {...stroke}>
          <path d="M3 16.6h18l-2.2 3.6H5.2z" fill="#4E7F9F" />
          <path d="M5.2 9.8h13.6l2.2 6.8H3z" fill="#9CC7E0" />
          <path d="M8.2 12.8h7.6" fill="none" stroke="#E6F6FF" strokeWidth="1.5" />
          <path d="M18.4 3.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill={YELLOW} strokeWidth="1.2" />
        </g>
      );
    case 'plastic':
      return (
        <g {...stroke}>
          <circle cx="8" cy="8.2" r="3.4" fill="#5BC2AC" />
          <circle cx="16.2" cy="9" r="3" fill="#5BC2AC" />
          <circle cx="11.8" cy="15.6" r="4" fill="#5BC2AC" />
          <circle cx="18" cy="17.2" r="2.4" fill="#5BC2AC" />
          <path d="M9.6 14.4c.8-.8 2.1-.9 3-.3" fill="none" stroke="#D6F7EF" strokeWidth="1.3" />
        </g>
      );
    case 'chip':
      return (
        <g {...stroke}>
          <path
            d="M7.2 3v3M11 3v3M14.8 3v3M7.2 18v3M11 18v3M14.8 18v3M3 7.2h3M3 11h3M3 14.8h3M18 7.2h3M18 11h3M18 14.8h3"
            fill="none"
          />
          <rect x="6" y="6" width="12" height="12" rx="2.2" fill="#2E7A70" />
          <rect x="9" y="9" width="6" height="6" rx="1.2" fill={YELLOW} strokeWidth="1.2" />
        </g>
      );
    case 'engine':
      return (
        <g {...stroke}>
          <Gear cx={12} cy={12} r={6.6} teeth={8} fill="#F2A43A" />
          <circle cx="12" cy="12" r="2.6" fill={CREAM} />
        </g>
      );
    case 'rocket':
      return (
        <g {...stroke}>
          <path d="M12 1.8c3.2 2.6 4 6.8 3.2 10.8H8.8C8 8.6 8.8 4.4 12 1.8z" fill={CREAM} />
          <path d="M8.8 9.6 5.3 13v3.2l3.5-1.9M15.2 9.6l3.5 3.4v3.2l-3.5-1.9" fill={ORANGE} />
          <circle cx="12" cy="8.4" r="1.7" fill={STEEL} strokeWidth="1.2" />
          <path d="M10 15.6c.2 2.4 1 4.2 2 6 1-1.8 1.8-3.6 2-6z" fill={YELLOW} strokeWidth="1.2" />
        </g>
      );
  }
}

export function ProductGlyph({
  type,
  size = 24,
  x,
  y,
}: {
  type: ItemType;
  size?: number;
  x?: number;
  y?: number;
}) {
  return (
    <svg
      className="glyph"
      width={size}
      height={size}
      x={x}
      y={y}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {glyphArt(type)}
    </svg>
  );
}

function Gear({ cx, cy, r, teeth, fill }: { cx: number; cy: number; r: number; teeth: number; fill: string }) {
  return (
    <g>
      {Array.from({ length: teeth }, (_, i) => (
        <rect
          key={i}
          x={cx - r * 0.19}
          y={cy - r * 1.16}
          width={r * 0.38}
          height={r * 0.34}
          rx={r * 0.07}
          fill={fill}
          stroke={INK}
          strokeWidth={2.4}
          transform={`rotate(${(360 / teeth) * i} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke={INK} strokeWidth={3} />
    </g>
  );
}

/* ----------------------------- machine artwork ---------------------------- */

const KIND_STYLE: Record<MachineKind, { body: string; panel: string; soft: string }> = {
  buyer: { body: '#B8D0D8', panel: '#98BAC5', soft: '#416873' },
  foundry: { body: '#F1E4C8', panel: '#E2D0AA', soft: '#8A6D43' },
  seller: { body: '#F1B84B', panel: '#E3A42E', soft: '#8C5E12' },
  research: { body: '#9AD3C5', panel: '#7CBFB0', soft: '#2F6A60' },
};

const LED_COLOR: Record<MachineStatus, string> = {
  running: '#75E4B5',
  starved: '#E9B949',
  blocked: '#E9B949',
  nofunds: '#E9B949',
  idle: '#C6D6D0',
};

const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

function ArtOreBuyer() {
  return (
    <g>
      <path d="M46 68 40 91M82 68 88 91" {...line} stroke={INK} strokeWidth={5} />
      <path d="M32 91h16M80 91h16" {...line} stroke={INK} strokeWidth={4} />
      <path d="M57 70h14l-4 12H61z" fill="#6E8E9B" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M40 39 51 27l12 10z" fill="#C98555" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <path d="M58 38 71 25l13 12z" fill="#8E5B3D" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <path d="M78 39 86 31l9 8z" fill="#D99A4E" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <path d="M34 39h60L82 69H46z" fill="#8FB1BD" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M44 47h40M48 56h32" {...line} stroke="#5F8592" strokeWidth={2.6} />
      <path d="M34 39h60" {...line} stroke={INK} strokeWidth={5} />
    </g>
  );
}

function ArtCoalBuyer() {
  return (
    <g>
      <circle cx="50" cy="83" r="8.5" fill="#182A2F" stroke={INK} strokeWidth={3} />
      <circle cx="80" cy="83" r="8.5" fill="#182A2F" stroke={INK} strokeWidth={3} />
      <circle cx="50" cy="83" r="3" fill={YELLOW} stroke={INK} strokeWidth={2} />
      <circle cx="80" cy="83" r="3" fill={YELLOW} stroke={INK} strokeWidth={2} />
      <circle cx="50" cy="40" r="8" fill="#1D3036" stroke={INK} strokeWidth={2.6} />
      <circle cx="64" cy="34" r="9" fill="#22363C" stroke={INK} strokeWidth={2.6} />
      <circle cx="78" cy="40" r="8" fill="#1D3036" stroke={INK} strokeWidth={2.6} />
      <path d="M60 29c2-2 5-2.4 7-1.4M47 35c1.4-1.4 3.2-1.8 4.8-1.2" {...line} stroke="#728892" strokeWidth={2} />
      <path d="M40 44h54l-7 34H47z" fill="#42565F" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M44 54h44M48 68h38" {...line} stroke="#2C3D44" strokeWidth={2.6} />
      <path d="M35 44h64" {...line} stroke={INK} strokeWidth={5} />
    </g>
  );
}

function ArtOilBuyer() {
  return (
    <g>
      <path d="M48 86h32" {...line} stroke={INK} strokeWidth={4} />
      <rect x="42" y="26" width="44" height="58" rx="14" fill="#2F7A82" stroke={INK} strokeWidth={3.2} />
      <ellipse cx="64" cy="29" rx="14" ry="3.4" fill="#4C9CA3" stroke={INK} strokeWidth={2.6} />
      <path d="M43 43h42M43 68h42" {...line} stroke="#1E5C63" strokeWidth={2.8} />
      <path
        d="M64 43c-9.5 11-9.5 20 0 20s9.5-9 0-20z"
        fill={CREAM}
        stroke={INK}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <path d="M86 62h12" {...line} stroke={INK} strokeWidth={4} />
      <circle cx="100" cy="62" r="6" fill={CREAM} stroke={INK} strokeWidth={2.6} />
      <path d="M96 62h8M100 58v8" {...line} stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

function ArtSiliconBuyer() {
  return (
    <g>
      <path
        d="M58 24h12v12l14 42c3 8-2 12-9 12H53c-7 0-12-4-9-12l14-42z"
        fill="#D9ECEE"
        fillOpacity={0.86}
        stroke={INK}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path
        d="M48 86l8-24 7 12 6-15 7 17 8 10z"
        fill="#6F9EC2"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M56 62v10M69 59l-1 11" {...line} stroke="#D8ECF7" strokeWidth={2} />
      <path d="M64 27v8" {...line} stroke="#FFFFFF" strokeWidth={2.2} opacity={0.85} />
      <path d="M56 24h16" {...line} stroke={INK} strokeWidth={4} />
    </g>
  );
}

function ArtAluminiumBuyer() {
  const sh = { fill: 'none', stroke: '#FFFFFF', strokeWidth: 2.2, strokeLinecap: 'round' as const, opacity: 0.75 };
  return (
    <g>
      <path d="M64 21v7" {...line} stroke={INK} strokeWidth={3} />
      <circle cx="64" cy="19.5" r="4.2" fill={YELLOW} stroke={INK} strokeWidth={2.6} />
      <path d="M52 28h24l5 18H47z" fill="#E1E8EB" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M42 50h44l6 18H36z" fill="#C8D3D8" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M33 72h62l6 18H27z" fill="#B5C3C9" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M56 33h12M47 55h26M38 77h42" {...sh} />
    </g>
  );
}

function ArtFuelBuyer() {
  return (
    <g>
      <path d="M46 36V26a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10" {...line} stroke={INK} strokeWidth={5} />
      <rect x="38" y="34" width="50" height="54" rx="9" fill={ORANGE} stroke={INK} strokeWidth={3.2} />
      <path d="M88 44l8-9h9l-5 10z" fill="#C94F1D" stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
      <path d="M42 75h42" {...line} stroke={CREAM} strokeWidth={3.4} opacity={0.9} />
      <path
        d="M63 44c-7 8.5-7 15 0 15s7-6.5 0-15z"
        fill={CREAM}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M47 40v4M80 40v4" {...line} stroke="#A83E13" strokeWidth={2.6} />
    </g>
  );
}

function ArtIronFoundry() {
  return (
    <g>
      <path d="M78 22h14v28H78z" fill="#BFA783" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <rect x="75" y="18" width="20" height="7" rx="3" fill={INK} />
      <g className="spr-smoke" fill={CREAM} opacity={0.7}>
        <circle cx="83" cy="14" r="2.6" />
        <circle cx="89" cy="12" r="2" />
        <circle cx="94" cy="15" r="1.7" />
      </g>
      <rect x="29" y="40" width="64" height="50" rx="15" fill="#D9C29A" stroke={INK} strokeWidth={3.2} />
      <path d="M36 54h50" {...line} stroke="#BFA57D" strokeWidth={2.6} />
      <path d="M47 90V72a17 17 0 0 1 34 0v18z" fill="#3B1F15" stroke={INK} strokeWidth={3} />
      <path className="spr-flame" d="M55 90c-4-9 3-13 4-22 7 6 12 9 9 16 3 0 4 3 4 6z" fill={ORANGE} />
      <path className="spr-flame2" d="M61 90c-2-5 2-8 3-12 4 4 5 6 4 9 1 1 1 2 2 3z" fill="#FFD166" />
      <circle cx="37" cy="47" r="2.2" fill="#8B6F48" />
      <circle cx="86" cy="47" r="2.2" fill="#8B6F48" />
    </g>
  );
}

function ArtSteelFoundry() {
  return (
    <g>
      <path d="M44 36c3-16 22-16 25 0" {...line} stroke={INK} strokeWidth={3.2} />
      <path d="M35 36h50l-6 30H41z" fill="#5D7480" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <ellipse cx="60" cy="37" rx="20" ry="4.4" fill="#BFE9F7" stroke="#4B7F9B" strokeWidth={2.2} />
      <path d="M83 40c12 4 9 23 2 34" {...line} stroke="#8FD3EC" strokeWidth={8} />
      <path className="spr-pour" d="M84 40c12 4 9 23 2 34" {...line} stroke="#F0FBFF" strokeWidth={2.6} />
      <path d="M59 78h31l5 12H54z" fill="#8FA4AE" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M65 79h20" {...line} stroke="#D7F2FF" strokeWidth={3} />
      <g fill="#E9FAFF" className="spr-sparkle">
        <path d="M88 49l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" />
        <circle cx="96" cy="65" r="2" fill={YELLOW} />
        <circle cx="78" cy="63" r="1.8" fill={CREAM} />
      </g>
      <path d="M31 36h58" {...line} stroke={INK} strokeWidth={5} />
      <path d="M46 46h16" {...line} stroke="#3F5661" strokeWidth={2.4} />
    </g>
  );
}

function ArtPlasticMaker() {
  return (
    <g>
      <path d="M49 22h30l-8 18H57z" fill="#7CBFB0" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <rect x="28" y="40" width="62" height="28" rx="9" fill="#5E7A84" stroke={INK} strokeWidth={3.2} />
      <path d="M40 42v24M78 42v24" {...line} stroke="#3F5761" strokeWidth={2.6} />
      <circle cx="52" cy="54" r="7" fill="#F1E4C8" stroke={INK} strokeWidth={2.6} />
      <path d="M48 54h8M52 50v8" {...line} stroke={INK} strokeWidth={2.4} />
      <path d="M90 46h10v16H90z" fill={ORANGE} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <g className="spr-drip" fill={MINT} stroke={INK} strokeWidth={2.2}>
        <circle cx="96" cy="70" r="4" />
        <circle cx="85" cy="81" r="4" />
        <circle cx="98" cy="84" r="3.4" />
      </g>
      <rect x="74" y="88" width="32" height="6" rx="3" fill="#C9B895" stroke={INK} strokeWidth={2.6} />
    </g>
  );
}

function ArtChipMaker() {
  return (
    <g>
      <path d="M36 32 54 44" {...line} stroke={INK} strokeWidth={5} />
      <circle cx="36" cy="31" r="5.5" fill={ORANGE} stroke={INK} strokeWidth={2.6} />
      <circle cx="56" cy="45" r="3.6" fill={YELLOW} stroke={INK} strokeWidth={2.2} />
      <rect x="30" y="48" width="68" height="40" rx="7" fill="#2E6B64" stroke={INK} strokeWidth={3.2} />
      <g {...line} stroke={YELLOW} strokeWidth={2.2}>
        <path d="M35 57h9l4 5M35 78h9l4-5M93 57h-9l-4 5M93 78h-9l-4-5" />
      </g>
      <g {...line} stroke={CREAM} strokeWidth={2}>
        <path d="M55 58H46M55 62H46M55 66H46M55 70H46M55 74H46M73 58H82M73 62H82M73 66H82M73 70H82M73 74H82" />
      </g>
      <rect x="53" y="56" width="22" height="22" rx="4" fill="#1B2E33" stroke={CREAM} strokeWidth={2.2} />
      <circle cx="64" cy="67" r="4" fill={MINT} />
      <circle cx="36" cy="52" r="2" fill={MINT} />
      <circle cx="92" cy="84" r="2" fill={ORANGE} />
    </g>
  );
}

function ArtEngineMaker() {
  return (
    <g>
      <g className="spr-spin">
        <Gear cx={54} cy={60} r={19} teeth={9} fill="#708793" />
      </g>
      <circle cx="54" cy="60" r="8.5" fill="#F1E4C8" stroke={INK} strokeWidth={3} />
      <circle cx="54" cy="60" r="3.2" fill={ORANGE} stroke={INK} strokeWidth={2} />
      <g className="spr-spin-rev">
        <Gear cx={88} cy={43} r={11} teeth={7} fill="#9FB4BC" />
      </g>
      <circle cx="88" cy="43" r="4" fill={INK} />
      <circle cx="88" cy="43" r="1.6" fill={YELLOW} />
      <path d="M30 35l9 8M98 62l-7-6" {...line} stroke={INK} strokeWidth={4} />
      <path d="M84 82c5-5 11-4 14-1" {...line} stroke={ORANGE} strokeWidth={4} />
      <g fill={YELLOW}>
        <circle cx="34" cy="72" r="2.2" />
        <circle cx="90" cy="85" r="2" />
      </g>
    </g>
  );
}

function ArtRocketAssembler() {
  return (
    <g>
      <rect x="32" y="34" width="8" height="56" rx="3" fill="#5E7A84" stroke={INK} strokeWidth={2.8} />
      <rect x="88" y="34" width="8" height="56" rx="3" fill="#5E7A84" stroke={INK} strokeWidth={2.8} />
      <path d="M40 50h12M76 50h12M40 74h10M78 74h10" {...line} stroke={INK} strokeWidth={3.4} />
      <path
        d="M64 21c11 9 12 27 7 44H57c-5-17-4-35 7-44z"
        fill={CREAM}
        stroke={INK}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path
        d="M64 22c4 3 7 8 8.6 14H58.4c1.2-6 2.8-11 5.6-14z"
        fill={ORANGE}
        stroke={INK}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <circle cx="64" cy="47" r="6" fill={STEEL} stroke={INK} strokeWidth={2.6} />
      <path
        d="M57 60 48 72v10l9-6zM71 60l9 12v10l-9-6z"
        fill={ORANGE}
        stroke={INK}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <path
        className="spr-flame"
        d="M58 67c0 9 2 16 6 22 4-6 6-13 6-22z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M61.5 69c0 6 1 10 2.5 14 1.5-4 2.5-8 2.5-14z" fill={ORANGE} />
    </g>
  );
}

function ArtResearchCenter() {
  return (
    <g>
      <ellipse
        cx="64"
        cy="54"
        rx="29"
        ry="9"
        fill="none"
        stroke={ORANGE}
        strokeWidth={2.2}
        opacity={0.5}
        transform="rotate(-24 64 54)"
      />
      <circle cx="89" cy="42" r="3.2" fill={ORANGE} stroke={INK} strokeWidth={2} />
      <path
        d="M58 23h12v11l14 42c3 8-2 12-9 12H53c-7 0-12-4-9-12l14-42z"
        fill={CREAM}
        fillOpacity={0.86}
        stroke={INK}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path
        d="M49 64h30l7 12c2 5-1 8-7 8H49c-6 0-9-3-7-8z"
        fill="#2E8C82"
        stroke={INK}
        strokeWidth={2.2}
        opacity={0.95}
      />
      <g className="spr-bubbles" fill="#D6F7EF">
        <circle cx="56" cy="74" r="3" />
        <circle cx="67" cy="67" r="2.2" />
        <circle cx="72" cy="77" r="2.6" />
      </g>
      <path d="M66 27v8" {...line} stroke="#FFFFFF" strokeWidth={2.2} opacity={0.8} />
      <path d="M55 22h18" {...line} stroke={INK} strokeWidth={4} />
    </g>
  );
}

function SellerArt({ type }: { type: ItemType }) {
  return (
    <g>
      <rect x="31" y="25" width="66" height="20" rx="8" fill={ORANGE} stroke={INK} strokeWidth={3.2} />
      <rect x="41" y="27.5" width="9" height="15" rx="2" fill={CREAM} opacity={0.92} />
      <rect x="59.5" y="27.5" width="9" height="15" rx="2" fill={CREAM} opacity={0.92} />
      <rect x="78" y="27.5" width="9" height="15" rx="2" fill={CREAM} opacity={0.92} />
      <rect x="33" y="47" width="62" height="42" rx="7" fill={CREAM} stroke={INK} strokeWidth={3.2} />
      <path d="M36 68h56" {...line} stroke="#D9D0BC" strokeWidth={2.4} />
      <ProductGlyph type={type} x={45} y={50} size={38} />
      <circle cx="91" cy="82" r="10" fill={YELLOW} stroke={INK} strokeWidth={2.8} />
      <text x="91" y="87.2" textAnchor="middle" className="sprite-coin-text" fontSize="14.5" fontWeight={800}>
        $
      </text>
    </g>
  );
}

function ArtFor({ defId }: { defId: string }) {
  switch (defId) {
    case 'ore-buyer':
      return <ArtOreBuyer />;
    case 'coal-buyer':
      return <ArtCoalBuyer />;
    case 'oil-buyer':
      return <ArtOilBuyer />;
    case 'silicon-buyer':
      return <ArtSiliconBuyer />;
    case 'aluminium-buyer':
      return <ArtAluminiumBuyer />;
    case 'fuel-buyer':
      return <ArtFuelBuyer />;
    case 'iron-foundry':
      return <ArtIronFoundry />;
    case 'steel-foundry':
      return <ArtSteelFoundry />;
    case 'plastic-maker':
      return <ArtPlasticMaker />;
    case 'chip-maker':
      return <ArtChipMaker />;
    case 'engine-maker':
      return <ArtEngineMaker />;
    case 'rocket-assembler':
      return <ArtRocketAssembler />;
    case 'research-center':
      return <ArtResearchCenter />;
    case 'iron-seller':
      return <SellerArt type="iron" />;
    case 'steel-seller':
      return <SellerArt type="steel" />;
    case 'plastic-seller':
      return <SellerArt type="plastic" />;
    case 'chip-seller':
      return <SellerArt type="chip" />;
    case 'engine-seller':
      return <SellerArt type="engine" />;
    case 'rocket-seller':
      return <SellerArt type="rocket" />;
    default:
      return null;
  }
}

/**
 * A machine sprite drawn at its real footprint. The board uses 64 units per
 * tile, so a 4x2 foundry is 256x128 units and a 1x2 seller is 64x128 units.
 * The same artwork is used for thumbnails by changing the viewBox.
 */
export function MachineSprite({
  defId,
  status = 'running',
  animate = false,
}: {
  defId: string;
  status?: MachineStatus;
  animate?: boolean;
}) {
  const def = getMachineDef(defId);
  const palette = KIND_STYLE[def.kind];
  const live = animate && status === 'running';
  const led = animate ? LED_COLOR[status] : '#75E4B5';
  const W = def.w * 64;
  const H = def.h * 64;
  const plateH = 16;
  const plateY = H - 23;
  const top = 9;
  const artW = W - 18;
  const artH = plateY - top - 4;
  const k = Math.min(artW / 104, artH / 86);
  const cx = W / 2;
  const cy = top + artH / 2;
  const plateFont = W >= 190 ? 12.2 : W >= 118 ? 10.4 : 8.2;
  const wide = artW > 128 * k + 46;
  const tall = artH > 96 * k + 52;
  return (
    <g className={`machine-sprite kind-${def.kind}${live ? ' is-running' : ''}`}>
      <rect x="5" y="6" width={W - 6} height={H - 7} rx="12" fill="#06171A" opacity={0.45} />
      <rect x="3" y="2" width={W - 6} height={H - 7} rx="11" fill={palette.body} stroke={INK} strokeWidth={3.2} />
      <rect x="8" y="7" width={W - 16} height={plateY - 9} rx="7" fill={palette.panel} opacity={0.55} />
      {wide && (
        <g fill={palette.soft} opacity={0.55}>
          <rect x="14" y={cy - 16} width="15" height="5" rx="2.5" />
          <rect x="14" y={cy - 4} width="15" height="5" rx="2.5" />
          <rect x="14" y={cy + 8} width="15" height="5" rx="2.5" />
          <rect x={W - 29} y={cy - 16} width="15" height="5" rx="2.5" />
          <rect x={W - 29} y={cy - 4} width="15" height="5" rx="2.5" />
          <rect x={W - 29} y={cy + 8} width="15" height="5" rx="2.5" />
        </g>
      )}
      {tall && (
        <g fill={palette.soft} opacity={0.42}>
          <rect x={cx - 13} y="15" width="26" height="4" rx="2" />
          <rect x={cx - 13} y={plateY - 9} width="26" height="4" rx="2" />
        </g>
      )}
      <g transform={`translate(${cx} ${cy}) scale(${k}) translate(-64 -62)`}>
        <ArtFor defId={defId} />
      </g>
      <circle cx="10" cy="9" r="1.7" fill={palette.soft} opacity={0.8} />
      <circle cx={W - 10} cy="9" r="1.7" fill={palette.soft} opacity={0.8} />
      <rect x="7" y={plateY} width={W - 14} height={plateH} rx="4.6" fill={INK} />
      <text
        x={cx}
        y={plateY + plateH * 0.73}
        textAnchor="middle"
        className="sprite-plate-text"
        fontSize={plateFont}
        fontWeight={800}
        letterSpacing={W >= 118 ? 1.1 : 0.4}
        fill={CREAM}
      >
        {def.plate}
      </text>
      <circle cx={W - 12} cy="13" r="4.6" fill={led} stroke={INK} strokeWidth={2} className={live ? 'sprite-led' : undefined} />
    </g>
  );
}

/** Standalone thumbnail for cards and the inspector. The viewBox keeps the real shape. */
export function MachineThumb({
  defId,
  size = 56,
  animate = false,
  status = 'running',
}: {
  defId: string;
  size?: number;
  animate?: boolean;
  status?: MachineStatus;
}) {
  const def = getMachineDef(defId);
  return (
    <svg
      className="machine-thumb"
      width={size}
      height={size}
      viewBox={`-5 -5 ${def.w * 64 + 10} ${def.h * 64 + 10}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <MachineSprite defId={defId} status={status} animate={animate} />
    </svg>
  );
}

/* ----------------------------- shared graphics ---------------------------- */

export function BrandMark({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="44" height="44" rx="12" fill={ORANGE} stroke={INK} strokeWidth={3} />
      <path d="M14 14v28" fill="none" stroke={CREAM} strokeWidth={5.4} strokeLinecap="round" />
      <path
        d="M14 14h18a7 7 0 0 1 0 14H17a7 7 0 0 1 0 14h17"
        fill="none"
        stroke={CREAM}
        strokeWidth={5.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ZoneMiniMap({
  owned,
  highlight,
  view,
}: {
  owned: string[];
  highlight?: string | null;
  /** Camera rectangle in map tiles: x, y, w, h. */
  view?: { x: number; y: number; w: number; h: number };
}) {
  return (
    <svg width="136" height="76" viewBox="0 0 68 38" aria-hidden="true" focusable="false">
      <rect width="68" height="38" rx="2" fill="#0C2226" />
      {ZONES.map((z) => {
        const isOwned = owned.includes(z.id);
        const isHi = highlight === z.id;
        return (
          <rect
            key={z.id}
            x={z.x + 0.3}
            y={z.y + 0.3}
            width={z.w - 0.6}
            height={z.h - 0.6}
            rx="0.6"
            fill={isOwned ? '#3B7D70' : isHi ? '#F26A2E' : '#DED9CA'}
            stroke={isHi ? '#F26A2E' : isOwned ? '#163E3B' : '#ABA592'}
            strokeWidth="0.5"
          />
        );
      })}
      {view && (
        <rect
          x={view.x}
          y={view.y}
          width={view.w}
          height={view.h}
          rx="0.6"
          fill="none"
          stroke="#F7F1E3"
          strokeWidth="0.9"
        />
      )}
    </svg>
  );
}

/* UI icons use a 24 grid and currentColor. */

export function IconBelt({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 16.5h6.5l4-9H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.4 9.2h10.8M3 20h6.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <path d="M16.6 4.2 20.4 7.5l-3.8 3.3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBulldozer({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 15.5h11.5l2 3.2H6.5L4 15.5z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M15.5 15.5V7.8h4.2l1.6 4.4v3.3" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
      <circle cx="8" cy="18.3" r="1.7" fill="currentColor" />
      <circle cx="15.8" cy="18.3" r="1.7" fill="currentColor" />
      <path d="M12 4.5v5M9.6 7.2 12 9.8l2.4-2.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconLock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconCheck({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 12.6 4.6 4.6L19 6.8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconArrow({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 12h14M12.5 6l6 6-6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconPause({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.4" height="14" rx="1.4" />
      <rect x="13.6" y="5" width="4.4" height="14" rx="1.4" />
    </svg>
  );
}

export function IconPlay({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7.5 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8a1 1 0 0 0-1.5.86z" />
    </svg>
  );
}

export function IconGear({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <Gear cx={16} cy={16} r={8.4} teeth={8} fill="#F26A2E" />
      <circle cx="16" cy="16" r="3.2" fill={CREAM} stroke={INK} strokeWidth="2.2" />
    </svg>
  );
}

export function IconCoin({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="11.5" fill={YELLOW} stroke={INK} strokeWidth="2.6" />
      <circle cx="16" cy="16" r="8" fill="none" stroke="#C68D18" strokeWidth="1.8" />
      <path
        d="M19.4 11.8c-.8-.9-2-1.3-3.4-1.3-2.4 0-4.2 1.2-4.2 3.1 0 3.7 7 2.2 7 5.2 0 1.5-1.4 2.6-3.6 2.6-1.6 0-3-.5-4-1.6M16 8.5v3M16 21.4v3"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconFlask({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M12 5h8v6l6.5 12.5A3 3 0 0 1 23.8 28H8.2a3 3 0 0 1-2.7-4.5L12 11z" fill={CREAM} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M9.4 19h13.2l3 5.6a1.3 1.3 0 0 1-1.2 1.9H7.6a1.3 1.3 0 0 1-1.2-1.9z" fill="#2E8C82" />
      <circle cx="14" cy="22" r="1.7" fill="#D6F7EF" />
      <circle cx="19" cy="23.5" r="1.2" fill="#D6F7EF" />
      <path d="M10 5h12" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function IconExpand({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6" stroke="currentColor" strokeWidth="2" />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6" stroke="currentColor" strokeWidth="2" strokeDasharray="2.6 2.4" />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6" stroke="currentColor" strokeWidth="2" strokeDasharray="2.6 2.4" />
      <path d="M16.8 13.5v6.2M13.7 16.6h6.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function MachineKindDot({ kind }: { kind: MachineKind }) {
  const colors: Record<MachineKind, string> = {
    buyer: '#9BBCC7',
    foundry: '#F1E4C8',
    seller: '#F1B84B',
    research: '#9AD3C5',
  };
  return <span className="kind-dot" style={{ background: colors[kind] }} aria-hidden="true" />;
}

/** A small item chip with icon and label, used in recipes and hints. */
export function ItemPill({ type, qty, prefix = '' }: { type: ItemType; qty?: number; prefix?: string }) {
  return (
    <span className="item-pill">
      <ProductGlyph type={type} size={18} />
      <span>
        {prefix}
        {qty !== undefined ? `${qty} ` : ''}
        {ITEMS[type].short}
      </span>
    </span>
  );
}

/** Used by the help dialog to show a miniature line in action. */
export function HelpLineArt() {
  return (
    <svg viewBox="0 0 260 92" className="help-line-art" aria-hidden="true">
      <rect x="6" y="18" width="62" height="62" rx="12" fill="#2A605C" />
      <rect x="99" y="18" width="62" height="62" rx="12" fill="#2A605C" />
      <rect x="192" y="18" width="62" height="62" rx="12" fill="#2A605C" />
      <path d="M68 49h31M161 49h31" stroke="#6CC5B0" strokeWidth="9" strokeLinecap="round" />
      <path d="M86 42l9 7-9 7M179 42l9 7-9 7" fill="none" stroke="#EAF7F2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <ProductGlyph type="ore" x={76} y={38} size={22} />
      <ProductGlyph type="iron" x={169} y={38} size={22} />
      <ProductGlyph type="iron" x={26} y={38} size={22} />
      <ProductGlyph type="iron" x={119} y={38} size={22} />
      <circle cx="223" cy="49" r="14" fill={YELLOW} stroke={INK} strokeWidth="2.6" />
      <text x="223" y="55" textAnchor="middle" className="sprite-coin-text" fontSize="18" fontWeight={800}>
        $
      </text>
    </svg>
  );
}

export { ZONE_BY_ID };
