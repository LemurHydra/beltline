import { CELL, WORLD_H, WORLD_W, ZONES, terrainRuns, zoneFloorRuns } from '../game/map';

/* Vector artwork for the 68x38 floor plan. The whole terrain is one SVG image,
   so panning and zooming stay light even though the map has 2,584 tiles. */

const C = CELL;

function runsPath(runs: Array<{ y: number; x: number; len: number }>): string {
  return runs.map((r) => `M${r.x * C} ${r.y * C}h${r.len * C}v${C}h-${r.len * C}Z`).join('');
}

/** Outline of a room's floor cells, used for locked-room shading and highlights. */
export const ZONE_FLOOR_PATH: Record<string, string> = Object.fromEntries(
  ZONES.map((z) => [z.id, runsPath(zoneFloorRuns(z.id))]),
);

const SV = `xmlns="http://www.w3.org/2000/svg" width="${WORLD_W}" height="${WORLD_H}" viewBox="0 0 ${WORLD_W} ${WORLD_H}"`;

function buildTerrainSvg(): string {
  const floor = runsPath(terrainRuns('floor'));
  const yard = runsPath(terrainRuns('yard'));
  const lane = runsPath(terrainRuns('lane'));

  return `<svg ${SV}>
  <defs>
    <pattern id="floor" width="128" height="128" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#DBD3C1"/>
      <rect x="64" width="64" height="64" fill="#D6CEBB"/>
      <rect y="64" width="64" height="64" fill="#D6CEBB"/>
      <rect x="64" y="64" width="64" height="64" fill="#DBD3C1"/>
      <path d="M64 0v128M0 64h128" stroke="#C4BAA4" stroke-width="1.4"/>
      <circle cx="32" cy="32" r="2" fill="#B9AD94"/>
      <circle cx="96" cy="32" r="2" fill="#B9AD94"/>
      <circle cx="32" cy="96" r="2" fill="#B9AD94"/>
      <circle cx="96" cy="96" r="2" fill="#B9AD94"/>
    </pattern>
    <pattern id="yard" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#447767"/>
      <path d="M0 0h64M0 0v64" stroke="#3A695B" stroke-width="2"/>
      <path d="M14 22c2-4 6-4 8 0M40 44c2-4 6-4 8 0" fill="none" stroke="#77A897" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M44 16l3-5M38 54l-3-5" stroke="#77A897" stroke-width="2.2" stroke-linecap="round"/>
    </pattern>
    <pattern id="lane" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#42636C"/>
      <path d="M0 0h64M0 0v64" stroke="#36555E" stroke-width="2"/>
      <rect x="7" y="28" width="20" height="8" rx="4" fill="#E4DBC6" opacity=".42"/>
      <rect x="38" y="28" width="19" height="8" rx="4" fill="#E4DBC6" opacity=".42"/>
    </pattern>
    <pattern id="wall" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#0C2226"/>
      <path d="M0 0h64M0 0v64" stroke="#0A1E22" stroke-width="2"/>
      <circle cx="9" cy="9" r="1.6" fill="#17373C"/>
      <circle cx="55" cy="55" r="1.6" fill="#17373C"/>
    </pattern>
  </defs>
  <rect width="${WORLD_W}" height="${WORLD_H}" fill="url(#wall)"/>
  <path d="${yard}" fill="url(#yard)"/>
  <path d="${lane}" fill="url(#lane)"/>
  <path d="${floor}" fill="url(#floor)"/>
  <path d="${floor}" fill="none" stroke="#8A7E68" stroke-opacity=".28" stroke-width="1.4"/>
</svg>`;
}

export const TERRAIN_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildTerrainSvg())}`;
