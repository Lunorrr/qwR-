import React from 'react';
import {
  PIXEL_CAT_FRAMES,
  PIXEL_CAT_GRID_SIZE,
  PURPLE_BLACK_CAT_PALETTE,
  type PixelCatPalette,
} from '../utils/pixelCatSprites';

interface LuxCatLogoProps {
  variant?: 'hero' | 'compact';
  frameIndex?: number;
  showWordmarkText?: boolean;
  className?: string;
}

function PixelCatBadgeSvg({
  frameIndex = 0,
  size = 76,
  palette = PURPLE_BLACK_CAT_PALETTE,
}: {
  frameIndex?: number;
  size?: number;
  palette?: PixelCatPalette;
}) {
  const safeIdx = Math.max(0, Math.min(PIXEL_CAT_FRAMES.length - 1, frameIndex));
  const frameRows = PIXEL_CAT_FRAMES[safeIdx];

  const runs: Array<{ x: number; y: number; w: number; fill: string }> = [];
  for (let y = 0; y < PIXEL_CAT_GRID_SIZE; y++) {
    const row = frameRows[y];
    let x = 0;
    while (x < PIXEL_CAT_GRID_SIZE) {
      const ch = row[x];
      if (ch === '.') {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < PIXEL_CAT_GRID_SIZE && row[end] === ch) {
        end++;
      }
      const fill = palette[ch as keyof PixelCatPalette];
      if (fill) {
        runs.push({ x, y, w: end - x, fill });
      }
      x = end;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${PIXEL_CAT_GRID_SIZE} ${PIXEL_CAT_GRID_SIZE}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="select-none shrink-0"
      style={{
        imageRendering: 'pixelated',
        filter: 'drop-shadow(0 8px 18px rgba(126, 34, 206, 0.55))',
      }}
    >
      {runs.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w}
          height={1}
          fill={r.fill}
        />
      ))}
    </svg>
  );
}

export function LuxCatLogo({
  variant = 'hero',
  frameIndex = 0,
  showWordmarkText = true,
  className = '',
}: LuxCatLogoProps) {
  if (variant === 'compact') {
    return (
      <div
        className={`inline-flex items-center gap-2 select-none ${className}`}
        aria-label="LUX UNBLOCKER"
      >
        <PixelCatBadgeSvg frameIndex={frameIndex} size={36} />
        {showWordmarkText && (
          <div className="flex flex-col leading-none">
            <span className="font-mono-tabular text-[12px] font-black tracking-[0.18em] text-[var(--lux-text)]">
              LUX
            </span>
            <span className="font-mono-tabular text-[9.5px] font-bold tracking-[0.2em] lux-accent-text">
              UNBLOCKER
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-3 select-none ${className}`}
      aria-label="LUX UNBLOCKER 8-Bit Cat Logo"
    >
      <PixelCatBadgeSvg frameIndex={frameIndex} size={78} />

      {showWordmarkText && (
        <div className="flex flex-col items-start text-left">
          <span
            className="font-mono-tabular text-xl sm:text-2xl font-black tracking-[0.2em] text-[var(--lux-text)]"
            style={{
              textShadow: '2px 2px 0 rgba(76, 29, 149, 0.72), 0 0 22px rgba(192, 132, 252, 0.5)',
            }}
          >
            LUX
          </span>
          <span
            className="font-mono-tabular text-xs sm:text-sm font-bold tracking-[0.28em] lux-accent-text -mt-0.5"
            style={{
              textShadow: '1px 1px 0 rgba(7, 4, 14, 0.45)',
            }}
          >
            UNBLOCKER
          </span>
        </div>
      )}
    </div>
  );
}
