import { useEffect, useRef } from 'react';

interface CutsceneCanvasProps {
  cycle: number;
  durationMs?: number;
}

interface StarParticle {
  x: number;
  y: number;
  z: number;
  pz: number;
  tint: number;
  size: number;
}

interface LightRibbon {
  angle: number;
  spread: number;
  lengthFactor: number;
  speed: number;
  tint: number;
}

function parseCssAccentRgb(): [number, number, number] {
  if (typeof document === 'undefined') return [168, 85, 247];
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue('--lux-accent')
    .trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) {
    return [
      parseInt(raw.slice(1, 3), 16),
      parseInt(raw.slice(3, 5), 16),
      parseInt(raw.slice(5, 7), 16),
    ];
  }
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    return [
      parseInt(raw[1] + raw[1], 16),
      parseInt(raw[2] + raw[2], 16),
      parseInt(raw[3] + raw[3], 16),
    ];
  }
  return [168, 85, 247];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function CutsceneCanvas({ cycle, durationMs = 4200 }: CutsceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rawCtx = canvas.getContext('2d', { alpha: false });
    if (!rawCtx) return;
    const ctx: CanvasRenderingContext2D = rawCtx;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const [ar, ag, ab] = parseCssAccentRgb();

    const STAR_COUNT = 150;
    const stars: StarParticle[] = Array.from({ length: STAR_COUNT }, (_, idx) => {
      const z = 0.08 + ((idx * 0.6180339887) % 1) * 0.92;
      const angle = idx * 2.3999632;
      const radius = 0.08 + Math.sqrt((idx + 1) / STAR_COUNT) * 0.95;
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius * 0.72,
        z,
        pz: z,
        tint: idx % 3,
        size: 1 + (idx % 3) * 0.45,
      };
    });

    const RIBBON_COUNT = 24;
    const ribbons: LightRibbon[] = Array.from({ length: RIBBON_COUNT }, (_, idx) => ({
      angle: (idx / RIBBON_COUNT) * Math.PI * 2,
      spread: 0.032 + (idx % 5) * 0.014,
      lengthFactor: 0.46 + (idx % 4) * 0.14,
      speed: (idx % 2 === 0 ? 1 : -1) * (0.14 + (idx % 3) * 0.06),
      tint: idx % 3,
    }));

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) * 0.001));
      prevTime = now;
      const elapsed = now - startTime;
      const p = clamp01(elapsed / durationMs);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const minDim = Math.min(width, height);
      const maxDim = Math.max(width, height);

      // Base obsidian void
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#020207';
      ctx.fillRect(0, 0, width, height);

      // Soft lower nebula curtain matching Lux ambient backdrop (emerges in Act 2 -> 3)
      const curtainAlpha = smoothstep(0.28, 0.84, p) * 0.44;
      if (curtainAlpha > 0.005) {
        const bgGrad = ctx.createRadialGradient(cx, height * 0.88, minDim * 0.05, cx, height * 0.62, maxDim * 0.75);
        bgGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${curtainAlpha})`);
        bgGrad.addColorStop(0.45, `rgba(67, 56, 202, ${curtainAlpha * 0.52})`);
        bgGrad.addColorStop(1, 'rgba(2, 2, 7, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Act 1 -> Act 2: Perspective Horizon Floor Grid (batched into 2 draw calls)
      const gridVis = smoothstep(0.05, 0.24, p) * (1 - smoothstep(0.62, 0.94, p) * 0.55);
      if (gridVis > 0.01) {
        const horizonY = cy + height * 0.09;
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${0.15 * gridVis})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = -8; i <= 8; i++) {
          ctx.moveTo(cx + i * 6, horizonY);
          ctx.lineTo(cx + i * (width * 0.14), height);
        }
        const scroll = (elapsed * 0.00075) % 1;
        for (let j = 0; j < 7; j++) {
          const depth = Math.pow((j + scroll) / 7, 2.2);
          const ly = horizonY + depth * (height - horizonY);
          ctx.moveTo(0, ly);
          ctx.lineTo(width, ly);
        }
        ctx.stroke();
      }

      // 3D Starfield Warp Rush (batched per tint -> only 3 stroke calls total per frame)
      const warpSpeed =
        0.18 +
        smoothstep(0.02, 0.16, p) * (1 - smoothstep(0.24, 0.54, p)) * 1.45;
      const starBrightness = smoothstep(0.03, 0.18, p);
      ctx.globalCompositeOperation = 'lighter';

      const tintRgb = [
        '245, 240, 255',
        `${ar}, ${ag}, ${ab}`,
        '129, 140, 248',
      ];
      const streakBuckets: Array<Array<[number, number, number, number]>> = [[], [], []];

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.pz = s.z;
        s.z -= dt * warpSpeed;
        if (s.z <= 0.02) {
          s.z += 0.98;
          s.pz = s.z;
        }
        const sx = cx + (s.x / s.z) * maxDim * 0.44;
        const sy = cy + (s.y / s.z) * maxDim * 0.44;
        const px = cx + (s.x / s.pz) * maxDim * 0.44;
        const py = cy + (s.y / s.pz) * maxDim * 0.44;
        if (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) continue;
        // Extend streak slightly if stationary/slow so stars stay crisp
        const dx = sx - px;
        const dy = sy - py;
        const tailX = Math.abs(dx) + Math.abs(dy) < 1.2 ? sx - s.x * 2 : px;
        const tailY = Math.abs(dx) + Math.abs(dy) < 1.2 ? sy - s.y * 2 : py;
        streakBuckets[s.tint].push([tailX, tailY, sx, sy]);
      }

      ctx.lineWidth = 1.6;
      for (let t = 0; t < 3; t++) {
        const segs = streakBuckets[t];
        if (segs.length === 0) continue;
        ctx.strokeStyle = `rgba(${tintRgb[t]}, ${0.62 * starBrightness})`;
        ctx.beginPath();
        for (let k = 0; k < segs.length; k++) {
          const [x0, y0, x1, y1] = segs[k];
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      }

      // Act 1: Center Anamorphic Horizon Slit Opening (0.00 -> 0.46)
      const slitOpen = smoothstep(0.01, 0.19, p);
      const slitCollapse = 1 - smoothstep(0.32, 0.56, p);
      const slitIntensity = slitOpen * slitCollapse;
      if (slitIntensity > 0.005) {
        const slitW = width * (0.15 + slitOpen * 0.82);
        const slitGrad = ctx.createLinearGradient(cx - slitW * 0.5, cy, cx + slitW * 0.5, cy);
        slitGrad.addColorStop(0, 'rgba(255,255,255,0)');
        slitGrad.addColorStop(0.25, `rgba(${ar}, ${ag}, ${ab}, ${0.55 * slitIntensity})`);
        slitGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * slitIntensity})`);
        slitGrad.addColorStop(0.75, 'rgba(129, 140, 248, 0.55)');
        slitGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = slitGrad;
        ctx.fillRect(cx - slitW * 0.5, cy - 1.5, slitW, 3);

        const slitHalo = ctx.createRadialGradient(cx, cy, 0, cx, cy, slitW * 0.34);
        slitHalo.addColorStop(0, `rgba(255, 255, 255, ${0.38 * slitIntensity})`);
        slitHalo.addColorStop(0.35, `rgba(${ar}, ${ag}, ${ab}, ${0.24 * slitIntensity})`);
        slitHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = slitHalo;
        ctx.fillRect(0, cy - 140, width, 280);
      }

      // Act 2 -> Act 3: Volumetric Prism Light Ribbons (3 radial-gradient fills instead of 26)
      const ribbonIntensity = smoothstep(0.22, 0.48, p) * (1 - smoothstep(0.84, 1.0, p) * 0.45);
      if (ribbonIntensity > 0.005) {
        const radius = minDim * 0.58;
        const ribbonTints = [`${ar}, ${ag}, ${ab}`, '192, 132, 252', '99, 102, 241'];
        for (let t = 0; t < 3; t++) {
          const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 0.92);
          grad.addColorStop(0, `rgba(255, 255, 255, ${0.14 * ribbonIntensity})`);
          grad.addColorStop(0.35, `rgba(${ribbonTints[t]}, ${0.095 * ribbonIntensity})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          for (let i = t; i < ribbons.length; i += 3) {
            const r = ribbons[i];
            const a = r.angle + elapsed * 0.00028 * r.speed;
            const len = radius * r.lengthFactor;
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a - r.spread) * len, cy + Math.sin(a - r.spread) * len);
            ctx.lineTo(cx + Math.cos(a + r.spread) * len, cy + Math.sin(a + r.spread) * len);
            ctx.closePath();
          }
          ctx.fill();
        }
      }

      // Act 2: Concentric Optical Astrolabe Rings + Faceted Refractive Prism
      const astroAlpha = smoothstep(0.24, 0.42, p) * (1 - smoothstep(0.68, 0.96, p) * 0.5);
      if (astroAlpha > 0.005) {
        const ringSpin = elapsed * 0.00065;
        const convergenceScale = 1.24 - smoothstep(0.24, 0.54, p) * 0.24;
        const rOuter = minDim * 0.24 * convergenceScale;
        const rMid = minDim * 0.17 * convergenceScale;
        const rInner = minDim * 0.105 * convergenceScale;

        ctx.save();
        ctx.translate(cx, cy);

        ctx.lineWidth = 1.3;
        ctx.strokeStyle = `rgba(236, 232, 255, ${0.42 * astroAlpha})`;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const baseA = ringSpin + (k * Math.PI * 2) / 3;
          ctx.moveTo(Math.cos(baseA) * rOuter, Math.sin(baseA) * rOuter);
          ctx.arc(0, 0, rOuter, baseA, baseA + Math.PI * 0.42);
        }
        ctx.stroke();

        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${0.55 * astroAlpha})`;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const baseA = -ringSpin * 1.45 + (k * Math.PI) / 2;
          ctx.moveTo(Math.cos(baseA) * rMid, Math.sin(baseA) * rMid);
          ctx.arc(0, 0, rMid, baseA, baseA + Math.PI * 0.26);
        }
        ctx.stroke();

        const diamondPhase = smoothstep(0.26, 0.52, p);
        const diamondFade = 1 - smoothstep(0.55, 0.74, p);
        if (diamondFade > 0.01) {
          ctx.rotate(ringSpin * 0.9);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.52 * diamondPhase * diamondFade})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -rInner);
          ctx.lineTo(rInner * 0.76, 0);
          ctx.lineTo(0, rInner);
          ctx.lineTo(-rInner * 0.76, 0);
          ctx.closePath();
          ctx.stroke();

          ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${0.42 * diamondPhase * diamondFade})`;
          ctx.beginPath();
          ctx.moveTo(-rInner * 0.76, 0);
          ctx.lineTo(rInner * 0.76, 0);
          ctx.moveTo(0, -rInner);
          ctx.lineTo(0, rInner);
          ctx.stroke();
        }

        ctx.restore();
      }

      // Act 2 -> Act 3 Convergence Shockwave Pulse
      if (p >= 0.49 && p <= 0.88) {
        const waveP = clamp01((p - 0.49) / 0.36);
        const easeWave = 1 - Math.pow(1 - waveP, 3);
        const waveRadius = minDim * 0.05 + easeWave * maxDim * 0.62;
        const waveAlpha = (1 - waveP) * 0.52;

        ctx.strokeStyle = `rgba(255, 255, 255, ${waveAlpha})`;
        ctx.lineWidth = Math.max(0.8, 3.2 * (1 - waveP));
        ctx.beginPath();
        ctx.arc(cx, cy, waveRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${waveAlpha * 0.8})`;
        ctx.lineWidth = Math.max(0.6, 5 * (1 - waveP));
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, waveRadius - 8), 0, Math.PI * 2);
        ctx.stroke();

        const flashAlpha = (1 - smoothstep(0.49, 0.72, p)) * 0.52;
        if (flashAlpha > 0.005) {
          const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, minDim * 0.42);
          flash.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
          flash.addColorStop(0.28, `rgba(216, 180, 254, ${flashAlpha * 0.62})`);
          flash.addColorStop(0.65, `rgba(${ar}, ${ag}, ${ab}, ${flashAlpha * 0.2})`);
          flash.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = flash;
          ctx.fillRect(0, 0, width, height);
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      const settleDim = smoothstep(0.56, 0.96, p) * 0.28;
      if (settleDim > 0.005) {
        ctx.fillStyle = `rgba(3, 3, 9, ${settleDim})`;
        ctx.fillRect(0, 0, width, height);
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [cycle, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
    />
  );
}
