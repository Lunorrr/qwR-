import { useEffect, useRef } from 'react';
import {
  PURPLE_BLACK_CAT_PALETTE,
  createInitialPixelCatState,
  drawPixelCatFrameToCanvas,
  stepPixelCatState,
  type PixelCatIdleStyle,
  type PixelCatPace,
  type PixelCatSize,
} from '../utils/pixelCatSprites';

interface PixelCatCompanionProps {
  enabled: boolean;
  pace?: PixelCatPace;
  size?: PixelCatSize;
  idleStyle?: PixelCatIdleStyle;
}

function getRenderPx(size: PixelCatSize): number {
  if (size === 'sm') return 52;
  if (size === 'lg') return 84;
  return 68;
}

function clampFollowerPoint(
  clientX: number,
  clientY: number,
  vw: number,
  vh: number,
): { x: number; y: number } {
  const margin = 42;
  const x = Math.min(Math.max(clientX - 46, margin), Math.max(margin, vw - margin));
  const y = Math.min(Math.max(clientY + 38, 64), Math.max(64, vh - margin));
  return { x, y };
}

export function PixelCatCompanion({
  enabled,
  pace = 'classic',
  size = 'md',
  idleStyle = 'playful',
}: PixelCatCompanionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paceRef = useRef(pace);
  const idleStyleRef = useRef(idleStyle);
  const sizeRef = useRef(size);

  paceRef.current = pace;
  idleStyleRef.current = idleStyle;
  sizeRef.current = size;

  const renderPx = getRenderPx(size);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const initialX = Math.round(vw * 0.87);
    const initialY = Math.round(vh * 0.83);

    let state = createInitialPixelCatState(initialX, initialY);
    const target = { x: initialX - 12, y: initialY - 10 };
    let rafId = 0;
    let idleTimerId = 0;
    let lastTimeMs = performance.now();
    let lastDrawnFrame = -1;
    let lastDrawnFlip = false;
    let lastPosKey = '';
    let lastBehaviorKey = '';

    const syncCanvasMetrics = () => {
      const px = getRenderPx(sizeRef.current);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.imageSmoothingEnabled = false;
    };

    const paintCat = (forceRedraw = false) => {
      syncCanvasMetrics();
      const px = getRenderPx(sizeRef.current);
      const half = px * 0.5;
      const rx = Math.round(state.x);
      const ry = Math.round(state.y);
      const posKey = `${rx}:${ry}`;
      if (forceRedraw || posKey !== lastPosKey) {
        canvas.style.transform = `translate3d(${Math.round(state.x - half)}px, ${Math.round(
          state.y - half,
        )}px, 0)`;
        canvas.dataset.catX = String(rx);
        canvas.dataset.catY = String(ry);
        lastPosKey = posKey;
      }
      if (forceRedraw || state.behavior !== lastBehaviorKey) {
        canvas.dataset.catBehavior = state.behavior;
        lastBehaviorKey = state.behavior;
      }

      const flipHorizontal = state.direction === 'west';
      if (
        forceRedraw ||
        lastDrawnFrame !== state.frameIndex ||
        lastDrawnFlip !== flipHorizontal
      ) {
        canvas.dataset.catFrame = String(state.frameIndex);
        ctx.clearRect(0, 0, px, px);
        drawPixelCatFrameToCanvas(
          ctx,
          state.frameIndex,
          px,
          flipHorizontal,
          PURPLE_BLACK_CAT_PALETTE,
        );
        lastDrawnFrame = state.frameIndex;
        lastDrawnFlip = flipHorizontal;
      }
    };

    paintCat(true);
    if (reducedMotion) return;

    const scheduleIdleOrActive = () => {
      if (rafId || idleTimerId) return;
      const dist = Math.hypot(target.x - state.x, target.y - state.y);
      if (dist > 14) {
        lastTimeMs = performance.now();
        rafId = window.requestAnimationFrame(loop);
      } else {
        idleTimerId = window.setTimeout(() => {
          idleTimerId = 0;
          const nowMs = performance.now();
          const dt = Math.min(0.2, Math.max(0.016, (nowMs - lastTimeMs) / 1000));
          lastTimeMs = nowMs;
          if (!document.hidden) {
            state = stepPixelCatState(state, target, dt, {
              pace: paceRef.current,
              idleStyle: idleStyleRef.current,
            });
            paintCat(false);
          }
          scheduleIdleOrActive();
        }, 160);
      }
    };

    const wakeTracking = () => {
      if (idleTimerId) {
        window.clearTimeout(idleTimerId);
        idleTimerId = 0;
      }
      if (!rafId) {
        lastTimeMs = performance.now();
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const updateTarget = (clientX: number, clientY: number) => {
      const next = clampFollowerPoint(
        clientX,
        clientY,
        window.innerWidth,
        window.innerHeight,
      );
      target.x = next.x;
      target.y = next.y;
      wakeTracking();
    };

    const onPointerMove = (ev: PointerEvent) => updateTarget(ev.clientX, ev.clientY);
    const onMouseMove = (ev: MouseEvent) => updateTarget(ev.clientX, ev.clientY);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    function loop(nowMs: number) {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      if (!document.hidden) {
        state = stepPixelCatState(state, target, dt, {
          pace: paceRef.current,
          idleStyle: idleStyleRef.current,
        });
        paintCat(false);
      }

      scheduleIdleOrActive();
    }

    scheduleIdleOrActive();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (idleTimerId) window.clearTimeout(idleTimerId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [enabled, size]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      width={renderPx}
      height={renderPx}
      data-testid="pixel-cat-companion"
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-30 select-none will-change-transform"
      style={{
        width: `${renderPx}px`,
        height: `${renderPx}px`,
        imageRendering: 'pixelated',
        filter: 'drop-shadow(0 6px 12px rgba(76, 29, 149, 0.45))',
      }}
    />
  );
}
