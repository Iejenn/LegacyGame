// Draws a face from a Look (engine/looks.ts): a soft "vinyl toy" portrait.
// Depth comes from gradients (light from the top left), soft shadows under
// the hair and chin, and glossy highlights on hair and eyes. Used on Spark
// profiles and as Wazzapp profile pictures.

import { useId } from 'react';
import type { Look } from '../engine/looks';

/** Lighter (by < 0) or darker (by > 0) version of a hex colour. */
function shade(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(by >= 0 ? v * (1 - by) : v + (255 - v) * -by)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Hair behind the head (long styles fall past the shoulders). */
function HairBack({ look, fill }: { look: Look; fill: string }) {
  switch (look.hair) {
    case 'long':
      return <path d="M23 46 Q20 14 50 13 Q80 14 77 46 L81 92 Q66 98 61 84 L39 84 Q34 98 19 92 Z" fill={fill} />;
    case 'locs':
      return (
        <g fill={fill}>
          {[23, 30, 37, 63, 70, 77].map((x, i) => (
            <rect key={x} x={x - 3.5} y={34} width={7} height={44 + (i % 3) * 7} rx={3.5} />
          ))}
        </g>
      );
    case 'ponytail':
      return <path d="M64 26 Q90 32 82 70 Q76 56 68 44 Z" fill={fill} />;
    case 'afro':
      return <circle cx={50} cy={38} r={31} fill={fill} />;
    case 'bob':
      return <path d="M24 46 Q22 15 50 14 Q78 15 76 46 L75 64 Q63 69 58 60 L42 60 Q37 69 25 64 Z" fill={fill} />;
    default:
      return null;
  }
}

/** Hair on top of the head. */
function HairFront({ look, fill }: { look: Look; fill: string }) {
  switch (look.hair) {
    case 'bald':
      return null;
    case 'buzz':
      return <path d="M28.5 40 Q29 18 50 18 Q71 18 71.5 40 Q62 29 50 29 Q38 29 28.5 40 Z" fill={fill} opacity={0.8} />;
    case 'short':
      return <path d="M27.5 42 Q25 14 50 14 Q75 14 72.5 42 Q68 27 57 27 Q46 31 35 27 Q30 32 27.5 42 Z" fill={fill} />;
    case 'side':
      return <path d="M27.5 44 Q24 13 53 13 Q76 15 72.5 42 Q65 24 43 29 Q32 32 27.5 44 Z" fill={fill} />;
    case 'curly':
      return (
        <g fill={fill}>
          {[29, 36, 43, 50, 57, 64, 71].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 19 : 23} r={7.5} />
          ))}
          <circle cx={26.5} cy={32} r={6.5} />
          <circle cx={73.5} cy={32} r={6.5} />
        </g>
      );
    case 'afro':
      return <path d="M28 36 Q50 22 72 36 Q68 20 50 18 Q32 20 28 36 Z" fill={fill} />;
    case 'bun':
      return (
        <g fill={fill}>
          <circle cx={50} cy={11} r={10} />
          <path d="M27.5 42 Q26 15 50 15 Q74 15 72.5 42 Q63 27 50 27 Q37 27 27.5 42 Z" />
        </g>
      );
    default:
      // long, bob, ponytail, locs: a fringe over the forehead.
      return <path d="M26.5 44 Q25 14 50 14 Q75 14 73.5 44 Q65 25 50 28 Q37 30 26.5 44 Z" fill={fill} />;
  }
}

export function Face({ look, size = 42, bg }: { look: Look; size?: number; bg?: string }) {
  // Gradient ids must be unique per face on the page.
  const id = useId().replace(/:/g, '');
  const g = (name: string) => `url(#${name}${id})`;
  const skinLight = shade(look.skin, -0.28);
  const skinDark = shade(look.skin, 0.22);
  const hairLight = shade(look.hairColor, -0.35);
  const hairDark = shade(look.hairColor, 0.35);
  const brow = shade(look.hairColor, 0.3);
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <defs>
        {/* Light comes from the top left. */}
        <radialGradient id={`skin${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="55%" stopColor={look.skin} />
          <stop offset="100%" stopColor={skinDark} />
        </radialGradient>
        <linearGradient id={`hair${id}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor={hairLight} />
          <stop offset="45%" stopColor={look.hairColor} />
          <stop offset="100%" stopColor={hairDark} />
        </linearGradient>
        <linearGradient id={`shirt${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shade(look.shirt, -0.2)} />
          <stop offset="100%" stopColor={shade(look.shirt, 0.35)} />
        </linearGradient>
        <radialGradient id={`iris${id}`} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor={shade(look.eyes, -0.45)} />
          <stop offset="100%" stopColor={shade(look.eyes, 0.25)} />
        </radialGradient>
        <radialGradient id={`blush${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff7a8a" stopOpacity={0.35} />
          <stop offset="100%" stopColor="#ff7a8a" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`bg${id}`} cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor={shade(bg ?? '#3a4256', -0.15)} />
          <stop offset="100%" stopColor={shade(bg ?? '#3a4256', 0.3)} />
        </radialGradient>
        <filter id={`soft${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      {bg && <rect width={100} height={100} fill={g('bg')} />}

      <HairBack look={look} fill={g('hair')} />
      {/* Shoulders: a rounded shirt with a soft fold at the collar. */}
      <path d="M12 100 Q13 80 34 75 L66 75 Q87 80 88 100 Z" fill={g('shirt')} />
      <path d="M38 75 Q50 86 62 75" stroke={shade(look.shirt, 0.4)} strokeWidth={2} fill="none" opacity={0.6} />
      {/* Neck, with the chin's shadow on it. */}
      <path d="M41 66 L59 66 L59 78 Q50 84 41 78 Z" fill={skinDark} />
      <ellipse cx={50} cy={68} rx={10} ry={4} fill="#000" opacity={0.22} filter={g('soft')} />

      {/* Ears, head. */}
      <ellipse cx={27} cy={50} rx={5.5} ry={7.5} fill={g('skin')} />
      <ellipse cx={73} cy={50} rx={5.5} ry={7.5} fill={g('skin')} />
      {look.earrings && (
        <g>
          <circle cx={27} cy={59} r={2.2} fill="#e9c75e" />
          <circle cx={73} cy={59} r={2.2} fill="#e9c75e" />
          <circle cx={26.4} cy={58.4} r={0.7} fill="#fff8d8" />
          <circle cx={72.4} cy={58.4} r={0.7} fill="#fff8d8" />
        </g>
      )}
      <ellipse cx={50} cy={46} rx={23} ry={26} fill={g('skin')} />
      {/* Soft shadow the hair casts on the forehead. */}
      {look.hair !== 'bald' && <ellipse cx={50} cy={30} rx={20} ry={6} fill="#000" opacity={0.16} filter={g('soft')} />}
      {/* Cheeks. */}
      <ellipse cx={36} cy={56} rx={6} ry={4} fill={g('blush')} />
      <ellipse cx={64} cy={56} rx={6} ry={4} fill={g('blush')} />

      {look.beard === 'full' && (
        <path d="M27.5 48 Q28 76 50 78 Q72 76 72.5 48 Q67 62 50 62 Q33 62 27.5 48 Z" fill={g('hair')} />
      )}
      {look.beard === 'stubble' && (
        <path d="M29.5 52 Q32 74 50 76 Q68 74 70.5 52 Q65 64 50 64 Q35 64 29.5 52 Z" fill={look.hairColor} opacity={0.28} />
      )}

      <HairFront look={look} fill={g('hair')} />
      {/* Glossy highlight on the hair. */}
      {look.hair !== 'bald' && look.hair !== 'buzz' && (
        <path d="M34 22 Q44 15 56 17" stroke="#fff" strokeOpacity={0.28} strokeWidth={3} fill="none" strokeLinecap="round" />
      )}
      {look.hair === 'bald' && <ellipse cx={42} cy={26} rx={7} ry={3.5} fill="#fff" opacity={0.18} />}

      {/* Brows. */}
      <path d="M35 37.5 Q40.5 34 45.5 37" stroke={brow} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <path d="M54.5 37 Q59.5 34 65 37.5" stroke={brow} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      {/* Eyes: big and glossy, with a lid shadow above. */}
      <ellipse cx={41} cy={45.5} rx={5} ry={4.6} fill="#fbfbfb" />
      <ellipse cx={59} cy={45.5} rx={5} ry={4.6} fill="#fbfbfb" />
      <circle cx={41.4} cy={46} r={3.3} fill={g('iris')} />
      <circle cx={59.4} cy={46} r={3.3} fill={g('iris')} />
      <circle cx={41.5} cy={46.2} r={1.5} fill="#111" />
      <circle cx={59.5} cy={46.2} r={1.5} fill="#111" />
      <circle cx={40.2} cy={44.6} r={1.1} fill="#fff" />
      <circle cx={58.2} cy={44.6} r={1.1} fill="#fff" />
      <path d="M36 43 Q41 40 46 43" stroke={skinDark} strokeWidth={1.4} fill="none" opacity={0.7} />
      <path d="M54 43 Q59 40 64 43" stroke={skinDark} strokeWidth={1.4} fill="none" opacity={0.7} />
      {look.lashes && (
        <g stroke="#1b1b1b" strokeWidth={1.3} strokeLinecap="round">
          <path d="M36 43.6 L34.4 42 M46 43.6 L47.6 42" />
          <path d="M54 43.6 L52.4 42 M64 43.6 L65.6 42" />
        </g>
      )}
      {/* Nose: a soft shadow and a tiny highlight instead of a line. */}
      <ellipse cx={51.5} cy={54} rx={3.2} ry={2.2} fill={skinDark} opacity={0.55} filter={g('soft')} />
      <ellipse cx={49.5} cy={51.5} rx={1.2} ry={2} fill="#fff" opacity={0.22} />
      {/* Mouth. */}
      <path
        d="M43.5 60.5 Q50 66.5 56.5 60.5 Q50 62.8 43.5 60.5 Z"
        fill={look.lashes ? '#c4586a' : shade(look.skin, 0.45)}
        stroke={look.lashes ? '#a94457' : shade(look.skin, 0.5)}
        strokeWidth={1}
        strokeLinejoin="round"
      />

      {look.glasses && (
        <g>
          <rect x={33} y={39.5} width={16} height={12} rx={5} fill="#fff" fillOpacity={0.12} stroke="#262626" strokeWidth={1.7} />
          <rect x={51} y={39.5} width={16} height={12} rx={5} fill="#fff" fillOpacity={0.12} stroke="#262626" strokeWidth={1.7} />
          <path d="M49 45 L51 45" stroke="#262626" strokeWidth={1.7} />
          <path d="M35.5 42 L39 41" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} strokeLinecap="round" />
          <path d="M53.5 42 L57 41" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
