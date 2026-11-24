import { useEffect, useState } from 'react';

const DEFAULT_CHIPS = ['CSE221', 'MAT216', 'CSE370', 'PHY111'];
const CHIP_SPOTS: [number, number, number][] = [[212, 92, -8], [62, 108, 6], [214, 236, 5], [60, 222, -5]];
const SWUNG = 'cc-needle-swung';

/** The Course Compass drawing. `needle` turns it; 40 degrees is its resting pose on the landing page. */
export default function CompassArt({ needle = 40, chips = DEFAULT_CHIPS, swing = false }: { needle?: number; chips?: string[]; swing?: boolean }) {
  const [animate, setAnimate] = useState(false);

  // the needle swings once per visit, and never for someone who asked for less motion
  useEffect(() => {
    if (!swing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      if (sessionStorage.getItem(SWUNG)) return;
      sessionStorage.setItem(SWUNG, '1');
    } catch {
      return;
    }
    setAnimate(true);
  }, [swing]);

  return (
    <svg viewBox="0 0 320 320" role="img" aria-hidden="true" style={{ width: '100%', maxWidth: 360 }}>
      <circle cx="160" cy="160" r="150" fill="var(--surface)" stroke="var(--line-2)" strokeWidth="2" />
      <circle cx="160" cy="160" r="118" fill="none" stroke="var(--line)" strokeWidth="2" strokeDasharray="4 8" />
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i * 10 * Math.PI) / 180;
        const long = i % 9 === 0;
        const r1 = long ? 128 : 136;
        return (
          <line key={i} x1={160 + Math.sin(a) * r1} y1={160 - Math.cos(a) * r1} x2={160 + Math.sin(a) * 146} y2={160 - Math.cos(a) * 146}
            stroke={long ? 'var(--violet)' : 'var(--line-2)'} strokeWidth={long ? 4 : 2} strokeLinecap="round" />
        );
      })}
      {([['N', 160, 44], ['E', 280, 166], ['S', 160, 288], ['W', 40, 166]] as const).map(([l, x, y]) => (
        <text key={l} x={x} y={y} textAnchor="middle" fontFamily="var(--mono)" fontWeight="700" fontSize="16" fill="var(--ink-2)">{l}</text>
      ))}
      <g className={animate ? 'needle swing' : 'needle'} style={{ '--to': `${needle}deg`, transform: `rotate(${needle}deg)`, transformOrigin: '160px 160px' } as React.CSSProperties}>
        <path d="M160 58 L176 160 L160 262 L144 160 Z" fill="var(--ink)" />
        <path d="M160 58 L176 160 L144 160 Z" fill="var(--lime)" stroke="var(--ink)" strokeWidth="2" />
      </g>
      <circle cx="160" cy="160" r="12" fill="var(--violet)" stroke="var(--surface)" strokeWidth="4" />
      {chips.slice(0, 4).map((c, i) => {
        const [x, y, r] = CHIP_SPOTS[i];
        return (
          <g key={c} transform={`rotate(${r} ${x} ${y})`}>
            <rect x={x - 38} y={y - 14} width="76" height="28" rx="8" fill="var(--lime-lo)" stroke="var(--lime)" />
            <text x={x} y={y + 5} textAnchor="middle" fontFamily="var(--mono)" fontWeight="700" fontSize="13" fill="var(--lime-ink)">{c}</text>
          </g>
        );
      })}
    </svg>
  );
}
