import { useEffect, useRef, useState } from 'react';
import type { WaveSpeed, WaveStyle } from '../utils/themes';

function parseCssColorRgb(rawColor: string): [number, number, number] {
  const clean = rawColor.trim();
  if (/^#[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(1, 3), 16),
      parseInt(clean.slice(3, 5), 16),
      parseInt(clean.slice(5, 7), 16),
    ];
  }
  if (/^#[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
      parseInt(clean[3] + clean[3], 16),
    ];
  }
  return [168, 85, 247];
}

interface InteractiveBackdropProps {
  paused?: boolean;
  waveStyle?: WaveStyle;
  waveSpeed?: WaveSpeed;
  showConstellation?: boolean;
  showBokehSparks?: boolean;
}

export function InteractiveBackdrop({
  paused = false,
  waveStyle = 'cartoony',
  waveSpeed = 'gentle',
  showConstellation = true,
  showBokehSparks = true,
}: InteractiveBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const showConstellationRef = useRef(showConstellation);
  const showBokehSparksRef = useRef(showBokehSparks);

  pausedRef.current = paused;
  showConstellationRef.current = showConstellation;
  showBokehSparksRef.current = showBokehSparks;

  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rawCtx = canvas.getContext('2d');
    if (!rawCtx) return;
    const ctx: CanvasRenderingContext2D = rawCtx;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    const spacing = 48;

    interface GridPoint {
      ox: number;
      oy: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      phase: number;
    }

    interface Spark {
      x: number;
      y: number;
      r: number;
      vy: number;
      phase: number;
    }

    let points: GridPoint[] = [];
    let sparks: Spark[] = [];
    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };
    let accentRgb: [number, number, number] = [168, 85, 247];
    let darkModeActive = document.documentElement.classList.contains('dark');
    let rafId = 0;

    const syncThemeVars = () => {
      const styles = getComputedStyle(document.documentElement);
      const val = styles.getPropertyValue('--lux-accent').trim();
      accentRgb = parseCssColorRgb(val);
      darkModeActive = document.documentElement.classList.contains('dark');
      setIsDark(darkModeActive);
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      if (showConstellationRef.current) {
        for (let i = 0; i < points.length; i++) {
          const pt = points[i];
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 0.72, 0, Math.PI * 2);
          ctx.fillStyle = darkModeActive
            ? 'rgba(225, 215, 255, 0.08)'
            : 'rgba(82, 71, 138, 0.12)';
          ctx.fill();
        }
      }
    };

    const rebuild = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width || window.innerWidth);
      height = Math.max(320, rect.height || window.innerHeight);
      dpr = 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / spacing) + 2;
      const rows = Math.ceil(height / spacing) + 2;
      const offsetX = ((width % spacing) - spacing) * 0.5;
      const offsetY = ((height % spacing) - spacing) * 0.5;

      const next: GridPoint[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ox = offsetX + c * spacing;
          const oy = offsetY + r * spacing;
          next.push({
            ox,
            oy,
            x: ox,
            y: oy,
            vx: 0,
            vy: 0,
            phase: c * 0.34 + r * 0.29,
          });
        }
      }
      points = next;

      const sparkList: Spark[] = [];
      for (let i = 0; i < 20; i++) {
        sparkList.push({
          x: ((i * 197 + 43) % 1000) / 1000 * width,
          y: ((i * 313 + 79) % 1000) / 1000 * height,
          r: 1.4 + (i % 4) * 0.75,
          vy: 10 + (i % 5) * 4.5,
          phase: i * 0.85,
        });
      }
      sparks = sparkList;

      drawStatic();
    };

    syncThemeVars();
    rebuild();
    if (reducedMotion) return;

    const onPointerMove = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ev.clientX - rect.left;
      const ny = ev.clientY - rect.top;
      if (pointer.active) {
        pointer.vx = Math.max(-12, Math.min(12, (nx - pointer.x) * 0.28));
        pointer.vy = Math.max(-12, Math.min(12, (ny - pointer.y) * 0.28));
      }
      pointer.x = nx;
      pointer.y = ny;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onResize = () => {
      syncThemeVars();
      rebuild();
    };

    const themeObserver = new MutationObserver(() => {
      syncThemeVars();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    const influence = 175;
    const influenceSq = influence * influence;
    let lastDrawMs = 0;

    function tick(nowMs: number) {
      if (document.hidden || pausedRef.current) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const minIntervalMs = pointer.active ? 16 : 66;
      const elapsed = nowMs - lastDrawMs;
      if (elapsed < minIntervalMs) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.08, elapsed * 0.001);
      lastDrawMs = nowMs;

      const tSec = nowMs * 0.001;
      ctx.clearRect(0, 0, width, height);
      const [ar, ag, ab] = accentRgb;

      if (pointer.active) {
        const grad = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 185);
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${darkModeActive ? 0.06 : 0.09})`);
        grad.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, 0.022)`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      if (showConstellationRef.current) {
        for (let i = 0; i < points.length; i++) {
          const pt = points[i];
          const shimmer = 0.5 + 0.5 * Math.sin(pt.phase - tSec * 0.85);
          const driftX = Math.sin(tSec * 0.45 + pt.phase) * 0.6;
          const driftY = Math.cos(tSec * 0.4 + pt.phase) * 0.6;

          let fx = (pt.ox + driftX - pt.x) * 0.12;
          let fy = (pt.oy + driftY - pt.y) * 0.12;
          let lum = 0;

          if (pointer.active) {
            const dx = pt.x - pointer.x;
            const dy = pt.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < influenceSq && d2 > 0.01) {
              const dist = Math.sqrt(d2);
              const falloff = 1 - dist / influence;
              lum = falloff * falloff;
              fx += (dx / dist) * falloff * 1.1 + pointer.vx * falloff * 0.055;
              fy += (dy / dist) * falloff * 1.1 + pointer.vy * falloff * 0.055;
            }
          }

          pt.vx = (pt.vx + fx) * 0.78;
          pt.vy = (pt.vy + fy) * 0.78;
          pt.x += pt.vx;
          pt.y += pt.vy;

          const baseAlpha = darkModeActive
            ? 0.04 + shimmer * 0.048
            : 0.07 + shimmer * 0.06;
          const rDot = 0.7 + lum * 1.15;
          const alpha = Math.min(0.68, baseAlpha + lum * 0.44);

          ctx.fillStyle = darkModeActive
            ? `rgba(228, 218, 255, ${alpha})`
            : `rgba(${ar}, ${ag}, ${ab}, ${alpha})`;
          ctx.fillRect(pt.x - rDot, pt.y - rDot, rDot * 2, rDot * 2);
        }
      }

      if (showBokehSparksRef.current) {
        for (let i = 0; i < sparks.length; i++) {
          const s = sparks[i];
          s.y -= s.vy * dt;
          if (s.y < -16) {
            s.y = height + 16;
            s.x = ((s.x + 173) % width);
          }
          const sx = s.x + Math.sin(tSec * 0.9 + s.phase) * 14;
          const glowAlpha = (darkModeActive ? 0.16 : 0.22) * (0.55 + 0.45 * Math.sin(tSec * 1.6 + s.phase));
          ctx.beginPath();
          ctx.arc(sx, s.y, s.r * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${glowAlpha * 0.32})`;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sx, s.y, s.r * 0.75, 0, Math.PI * 2);
          ctx.fillStyle = darkModeActive
            ? `rgba(243, 232, 255, ${glowAlpha})`
            : `rgba(${ar}, ${ag}, ${ab}, ${glowAlpha * 1.25})`;
          ctx.fill();
        }
      }

      pointer.vx *= 0.84;
      pointer.vy *= 0.84;

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const waveAnimClass =
    waveSpeed === 'still'
      ? 'lux-blur-orb-still'
      : waveSpeed === 'lively'
        ? 'lux-blur-orb-lively'
        : 'lux-blur-orb';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[var(--lux-bg)] transition-colors duration-300"
    >
      {/* Constellation Micro-Dot Matrix & Floating Bokeh Sparks */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Sculpted Lower Horizon Waves */}
      {waveStyle !== 'minimal' && (
        <div
          className={`${waveAnimClass} absolute inset-x-[-8%] -bottom-[10%] h-[58vh] min-h-[360px] transition-opacity duration-300 ${
            isDark ? 'opacity-90' : 'opacity-48'
          }`}
          style={{
            background: isDark
              ? 'radial-gradient(ellipse 75% 58% at 22% 88%, rgba(79, 70, 229, 0.28), transparent 68%), radial-gradient(ellipse 70% 56% at 82% 84%, rgba(168, 85, 247, 0.24), transparent 68%)'
              : 'radial-gradient(ellipse 75% 58% at 22% 88%, rgba(129, 140, 248, 0.24), transparent 68%), radial-gradient(ellipse 70% 56% at 82% 84%, rgba(192, 132, 252, 0.22), transparent 68%)',
          }}
        >
          <svg
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
            className="w-full h-full opacity-60"
          >
            <defs>
              <linearGradient id="luxWaveIndigo" x1="0%" y1="100%" x2="85%" y2="0%">
                <stop offset="0%" stopColor={isDark ? '#1e1b4b' : '#c7d2fe'} stopOpacity="0.88" />
                <stop offset="45%" stopColor={isDark ? '#4338ca' : '#818cf8'} stopOpacity="0.72" />
                <stop offset="100%" stopColor={isDark ? '#6d28d9' : '#a78bfa'} stopOpacity="0.84" />
              </linearGradient>
              <linearGradient id="luxWaveViolet" x1="10%" y1="90%" x2="95%" y2="10%">
                <stop offset="0%" stopColor={isDark ? '#6d28d9' : '#ddd6fe'} stopOpacity="0.85" />
                <stop offset="52%" stopColor={isDark ? '#a855f7' : '#c084fc'} stopOpacity="0.62" />
                <stop offset="100%" stopColor={isDark ? '#4f46e5' : '#93c5fd'} stopOpacity="0.78" />
              </linearGradient>
              <linearGradient id="luxWaveCrest" x1="0%" y1="50%" x2="100%" y2="20%">
                <stop offset="0%" stopColor="#818cf8" stopOpacity="0.48" />
                <stop offset="48%" stopColor="#c084fc" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#e879f9" stopOpacity="0.44" />
              </linearGradient>
            </defs>

            {waveStyle === 'cartoony' && (
              <>
                <path
                  d="M -60 470 C 160 280, 390 290, 590 365 C 810 445, 980 280, 1210 190 C 1340 140, 1460 155, 1510 215 L 1510 640 L -60 640 Z"
                  fill="url(#luxWaveIndigo)"
                />
                <path
                  d="M -40 530 C 180 390, 360 350, 560 420 C 760 490, 990 430, 1180 245 C 1285 142, 1410 190, 1490 315 L 1490 640 L -40 640 Z"
                  fill="url(#luxWaveViolet)"
                />
                <path
                  d="M -20 510 C 155 415, 340 410, 515 470 C 660 520, 825 495, 955 405 C 1075 320, 1170 250, 1265 210 C 1175 315, 1015 470, 795 545 C 540 620, 210 560, -20 595 Z"
                  fill="url(#luxWaveCrest)"
                />
                <path
                  d="M 650 610 C 675 510, 745 430, 855 415 C 960 400, 1020 275, 1135 280 C 1210 285, 1215 395, 1150 470 C 1075 555, 950 585, 845 615 Z"
                  fill={isDark ? '#000000' : 'var(--lux-bg)'}
                  opacity="0.92"
                />
                <path
                  d="M 1180 620 C 1220 495, 1315 395, 1475 370 L 1495 625 Z"
                  fill={isDark ? '#000000' : 'var(--lux-bg)'}
                  opacity="0.9"
                />
              </>
            )}

            {waveStyle === 'neon-ribbon' && (
              <>
                <path
                  d="M -60 420 Q 280 220, 680 390 T 1500 240"
                  fill="none"
                  stroke="url(#luxWaveIndigo)"
                  strokeWidth="36"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <path
                  d="M -60 495 Q 340 310, 740 445 T 1500 320"
                  fill="none"
                  stroke="url(#luxWaveViolet)"
                  strokeWidth="22"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <path
                  d="M -60 545 Q 390 385, 790 500 T 1500 410"
                  fill="none"
                  stroke="#e879f9"
                  strokeWidth="8"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </>
            )}

            {waveStyle === 'rolling-tide' && (
              <>
                <path
                  d="M -40 380 Q 190 290, 420 380 T 900 380 T 1480 350 L 1480 640 L -40 640 Z"
                  fill="url(#luxWaveIndigo)"
                />
                <path
                  d="M -40 450 Q 220 350, 480 450 T 980 440 T 1500 420 L 1500 640 L -40 640 Z"
                  fill="url(#luxWaveViolet)"
                />
                <path
                  d="M -40 520 Q 260 445, 560 525 T 1100 510 T 1520 490 L 1520 640 L -40 640 Z"
                  fill="url(#luxWaveCrest)"
                />
              </>
            )}
          </svg>
        </div>
      )}

      {/* Mode-Adaptive Sky Mask Preserving Crisp Center Readability */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'linear-gradient(180deg, #000000 0%, rgba(0, 0, 0, 0.96) 44%, rgba(0, 0, 0, 0.35) 72%, rgba(0, 0, 0, 0.14) 100%)'
            : 'linear-gradient(180deg, var(--lux-bg) 0%, color-mix(in srgb, var(--lux-bg) 88%, transparent) 46%, color-mix(in srgb, var(--lux-bg) 24%, transparent) 80%, transparent 100%)',
        }}
      />
    </div>
  );
}
