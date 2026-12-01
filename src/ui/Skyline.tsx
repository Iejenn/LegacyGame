// Title-screen illustration: a night city, lit windows, a streetlamp, and
// one small figure sitting on the pavement under it. Pure SVG, no assets.
// Window layout is fixed (seeded), so it looks the same every visit.

import { useMemo } from 'react';

interface Building {
  x: number;
  w: number;
  h: number;
  shade: string;
}

const BUILDINGS: Building[] = [
  { x: 0, w: 58, h: 150, shade: '#16130e' },
  { x: 52, w: 44, h: 200, shade: '#1b1711' },
  { x: 92, w: 70, h: 120, shade: '#14110d' },
  { x: 158, w: 40, h: 215, shade: '#1d1912' },
  { x: 194, w: 66, h: 165, shade: '#17140f' },
  { x: 256, w: 36, h: 105, shade: '#14110d' },
  { x: 288, w: 62, h: 185, shade: '#1b1711' },
  { x: 346, w: 48, h: 130, shade: '#16130e' },
  { x: 390, w: 30, h: 205, shade: '#1d1912' },
];

const W = 420;
const H = 420;
const GROUND = 388;

/** Tiny seeded random so the windows are stable between renders. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export function Skyline() {
  const windows = useMemo(() => {
    const rand = seeded(25);
    const list: { x: number; y: number; on: boolean; delay: number }[] = [];
    for (const b of BUILDINGS) {
      for (let y = GROUND - b.h + 14; y < GROUND - 16; y += 14) {
        for (let x = b.x + 7; x < b.x + b.w - 9; x += 11) {
          const r = rand();
          if (r < 0.62) list.push({ x, y, on: r < 0.3, delay: Math.round(rand() * 12) });
        }
      }
    }
    return list;
  }, []);

  return (
    <svg className="skyline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <radialGradient id="moon" cx="0.82" cy="0.42" r="0.55">
          <stop offset="0" stopColor="#e3b94f" stopOpacity="0.25" />
          <stop offset="1" stopColor="#e3b94f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lamp" cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#ffe08a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="street" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1610" />
          <stop offset="1" stopColor="#0b0a08" />
        </linearGradient>
      </defs>

      <rect width={W} height={H} fill="url(#moon)" />
      <circle cx="352" cy="168" r="14" fill="#f2ead8" opacity="0.85" />
      <circle cx="358" cy="163" r="12" fill="#0b0a08" opacity="0.92" />

      {BUILDINGS.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={GROUND - b.h} width={b.w} height={b.h} fill={b.shade} />
          <rect x={b.x} y={GROUND - b.h} width={b.w} height="2" fill="#2b261d" />
        </g>
      ))}
      {windows.map((w, i) => (
        <rect
          key={i}
          className={w.on ? 'win on' : 'win'}
          style={{ animationDelay: `${w.delay}s` }}
          x={w.x}
          y={w.y}
          width="5"
          height="7"
          rx="0.5"
        />
      ))}

      {/* Street */}
      <rect x="0" y={GROUND} width={W} height={H - GROUND} fill="url(#street)" />
      <rect x="0" y={GROUND} width={W} height="1.5" fill="#3a3326" />

      {/* Streetlamp and its pool of light */}
      <polygon points={`250,${GROUND - 92} 214,${GROUND} 286,${GROUND}`} fill="url(#lamp)" />
      <rect x="248.5" y={GROUND - 100} width="3" height="100" fill="#2b261d" />
      <rect x="244" y={GROUND - 102} width="12" height="5" rx="2" fill="#3a3326" />
      <circle cx="250" cy={GROUND - 95} r="3.5" fill="#ffe08a" />

      {/* You: sitting against the lamp post, knees up, a small sign */}
      <g fill="#050404">
        <circle cx="262" cy={GROUND - 27} r="5" />
        <path d={`M257 ${GROUND - 22} q5 -2 10 0 l2 14 l9 0 l1 8 l-22 0 z`} />
      </g>
      <rect x="270" y={GROUND - 14} width="11" height="8" fill="#d9c79c" transform={`rotate(-6 275 ${GROUND - 10})`} />
      <text x="275.5" y={GROUND - 8.5} fontSize="5" textAnchor="middle" fill="#1a1408" fontFamily="Georgia, serif" transform={`rotate(-6 275 ${GROUND - 10})`}>
        $25
      </text>
    </svg>
  );
}
