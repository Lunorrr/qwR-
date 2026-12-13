import { useEffect, useMemo, useState } from 'react';

interface GameIconProps {
  title: string;
  src: string;
  className?: string;
  aspectSquare?: boolean;
  priority?: boolean;
}

const COVER_PALETTES = [
  ['#2e1065', '#6d28d9', '#c084fc'],
  ['#1e1b4b', '#4338ca', '#818cf8'],
  ['#3b0764', '#9333ea', '#e879f9'],
  ['#0f172a', '#0284c7', '#38bdf8'],
  ['#31102f', '#be185d', '#f472b6'],
  ['#1a1033', '#7c3aed', '#a78bfa'],
  ['#1c1917', '#b45309', '#f59e0b'],
  ['#06281e', '#059669', '#34d399'],
] as const;

function hashTitle(title: string): number {
  let h = 2166136261;
  for (let i = 0; i < title.length; i++) {
    h ^= title.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Renders real high-res game cover artwork over a deterministic custom-styled
 * gradient & monogram poster layer so tiles look rich while loading or offline.
 */
export function GameIcon({
  title,
  src,
  className = '',
  aspectSquare = false,
  priority = false,
}: GameIconProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
    setLoaded(false);
  }, [src]);

  const { initials, palette, angle } = useMemo(() => {
    const clean = title.trim();
    const words = clean.split(/[\s:\-_]+/).filter(Boolean);
    const chars =
      words.length >= 2
        ? `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase()
        : clean.slice(0, 2).toUpperCase();
    const h = hashTitle(clean || 'LX');
    return {
      initials: chars || 'LX',
      palette: COVER_PALETTES[h % COVER_PALETTES.length],
      angle: 118 + (h % 45),
    };
  }, [title]);

  return (
    <div
      className={`relative overflow-hidden bg-[#0c0a16] select-none ${
        aspectSquare ? 'aspect-square' : 'aspect-[4/3]'
      } ${className}`}
      aria-label={title}
    >
      {/* Rich deterministic poster layer always visible beneath / on error */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center p-3"
        style={{
          background: `radial-gradient(circle at 78% 18%, ${palette[2]}44 0%, transparent 56%), linear-gradient(${angle}deg, ${palette[0]} 0%, ${palette[1]} 68%, #07050f 100%)`,
        }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        <span className="relative z-10 text-xl sm:text-2xl font-extrabold tracking-tight text-white/90 drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]">
          {initials}
        </span>
        <span className="relative z-10 mt-1 text-[10px] font-medium text-white/75 line-clamp-1 max-w-full px-1 text-center">
          {title}
        </span>
      </div>

      {!failed && src && (
        <img
          src={src}
          alt={title}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`relative z-10 w-full h-full object-cover block transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
