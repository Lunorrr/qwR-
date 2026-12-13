import { useEffect, useRef } from 'react';
import { ambientAudio } from '../utils/ambientAudio';
import { useMusicPlayer } from '../utils/musicContext';
import type { VisualizerMode } from '../utils/themes';

interface AudioVisualizerProps {
  mode?: VisualizerMode;
  sensitivity?: number;
  height?: number;
  compact?: boolean;
  active?: boolean;
  className?: string;
}

export function AudioVisualizer({
  mode = 'spectrum',
  sensitivity = 1.2,
  height = 56,
  compact = false,
  active,
  className = '',
}: AudioVisualizerProps) {
  const { isPlaying: musicPlaying, currentTime, getFrequencyData } = useMusicPlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  const isLive = active ?? (musicPlaying || ambientAudio.isPlaying());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const binCount = 64;
    const fftBuffer = new Uint8Array(new ArrayBuffer(binCount));
    const smoothBars = new Float32Array(binCount).fill(0.08);
    let rafId = 0;

    let cssW = canvas.clientWidth || (compact ? 72 : 260);
    let cssH = height;

    const syncSize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(40, Math.round(rect.width || canvas.clientWidth || (compact ? 72 : 260)));
      cssH = height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncSize())
        : null;
    if (ro) ro.observe(canvas);

    const draw = (nowMs: number) => {
      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue('--lux-accent').trim() || '#a855f7';
      const isDark = document.documentElement.classList.contains('dark');
      const secondary = isDark ? '#e9d5ff' : '#312e81';

      const w = cssW;
      const h = cssH;
      ctx.clearRect(0, 0, w, h);

      const hasMusicFft = musicPlaying && getFrequencyData(fftBuffer);
      const hasAmbientFft = !hasMusicFft && ambientAudio.getFrequencyData(fftBuffer);
      const hasRealFft = hasMusicFft || hasAmbientFft;
      const gain = Math.max(0.4, Math.min(2.5, sensitivity));
      const t = nowMs * 0.001 + currentTimeRef.current * 0.35;

      const count = compact ? 14 : mode === 'wave' ? 48 : 36;

      for (let i = 0; i < count; i++) {
        let energy = 0.08;
        if (hasRealFft) {
          const binIdx = Math.min(binCount - 1, Math.floor((i / count) * (binCount * 0.72)));
          energy = (fftBuffer[binIdx] / 255) * gain;
        } else if (isLive && !reducedMotion) {
          const pos = i / Math.max(1, count - 1);
          const bassEnv = Math.exp(-pos * 2.2) * (0.55 + 0.45 * Math.sin(t * 4.2));
          const midWave =
            0.35 * Math.abs(Math.sin(t * 5.6 + i * 0.42)) +
            0.25 * Math.abs(Math.cos(t * 8.1 - i * 0.27));
          const highSpark = pos > 0.55 ? 0.22 * Math.abs(Math.sin(t * 11.4 + i * 0.9)) : 0;
          energy = (0.14 + bassEnv * 0.48 + midWave * 0.46 + highSpark) * gain;
        } else {
          energy = 0.08 + 0.06 * Math.abs(Math.sin(i * 0.48));
        }

        const clamped = Math.max(0.05, Math.min(1, energy));
        smoothBars[i] += (clamped - smoothBars[i]) * (isLive ? 0.28 : 0.14);
      }

      if (mode === 'wave' && !compact) {
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, secondary);
        grad.addColorStop(0.5, accent);
        grad.addColorStop(1, secondary);

        ctx.beginPath();
        const midY = h * 0.5;
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * w;
          const amp = smoothBars[i] * (h * 0.42);
          const y = midY + Math.sin(i * 0.65 + t * 5.2) * amp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = isLive ? 2.4 : 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = isLive ? 0.95 : 0.4;
        ctx.stroke();

        // Mirror subtle fill
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * w;
          const amp = smoothBars[i] * (h * 0.34);
          const y = midY - Math.sin(i * 0.65 + t * 5.2) * amp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = isLive ? 0.45 : 0.18;
        ctx.stroke();
      } else if (mode === 'radial' && !compact) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const baseR = Math.min(w, h) * 0.24;
        const maxReach = Math.min(w, h) * 0.24;
        const radialBins = 32;
        ctx.lineCap = 'round';
        for (let i = 0; i < radialBins; i++) {
          const angle = (i / radialBins) * Math.PI * 2 - Math.PI * 0.5 + (isLive ? t * 0.35 : 0);
          const val = smoothBars[i % count];
          const r1 = baseR;
          const r2 = baseR + Math.max(3, val * maxReach);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
          ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
          ctx.strokeStyle = i % 3 === 0 ? secondary : accent;
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = isLive ? 0.9 : 0.36;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = isLive ? 0.55 : 0.25;
        ctx.stroke();
      } else {
        // 'spectrum' (mirrored gradient peaks) or 'bars' (studio ledger columns)
        const gap = compact ? 2 : 3;
        const barW = Math.max(2, (w - gap * (count - 1)) / count);
        const grad = ctx.createLinearGradient(0, h, 0, 0);
        grad.addColorStop(0, accent);
        grad.addColorStop(1, secondary);
        ctx.fillStyle = mode === 'bars' ? accent : grad;

        for (let i = 0; i < count; i++) {
          const val = smoothBars[i];
          const x = i * (barW + gap);
          const barH = Math.max(3, val * (h - 4));
          if (mode === 'spectrum' && !compact) {
            const yTop = (h - barH) * 0.5;
            ctx.globalAlpha = isLive ? 0.92 : 0.34;
            ctx.beginPath();
            ctx.roundRect(x, yTop, barW, barH, Math.min(4, barW * 0.5));
            ctx.fill();
          } else {
            const y = h - barH;
            ctx.globalAlpha = isLive ? 0.92 : 0.34;
            ctx.beginPath();
            ctx.roundRect(x, y, barW, barH, Math.min(3, barW * 0.5));
            ctx.fill();
          }
        }
      }

      ctx.globalAlpha = 1;
      if (!reducedMotion && isLive) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [mode, sensitivity, height, compact, isLive, musicPlaying, getFrequencyData]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      aria-hidden="true"
      className={`block w-full ${className}`}
    />
  );
}
