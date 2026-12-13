import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Cat,
  Check,
  EyeOff,
  Gauge,
  Globe,
  Headphones,
  Layers,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Sun,
  Waves,
} from 'lucide-react';
import {
  AMBIENT_SOUND_PRESETS,
  type AmbientSoundscapeId,
} from '../utils/ambientAudio';
import {
  PIXEL_CAT_FRAME_COUNT,
  PURPLE_BLACK_CAT_PALETTE,
  drawPixelCatFrameToCanvas,
  type PixelCatIdleStyle,
  type PixelCatPace,
  type PixelCatSize,
} from '../utils/pixelCatSprites';
import {
  DEFAULT_SETTINGS,
  type PortalSettings,
  type TabCloakPreset,
} from '../utils/portalLogic';
import {
  CORS_RELAY_PRESETS,
  WISP_BARE_PRESETS,
  formatHealthStateLabel,
  type EndpointHealthState,
  type ProxyEngineType,
  type SearchEngineType,
  type TransportStatus,
} from '../utils/proxyEngine';
import {
  DEFAULT_THEME_SETTINGS,
  LIGHT_THEME_PRESETS,
  THEME_PRESETS,
  getPresetThemeSettings,
  type CornerStyle,
  type GlassIntensity,
  type ThemeMode,
  type ThemeSettings,
  type VisualizerMode,
  type WaveSpeed,
  type WaveStyle,
} from '../utils/themes';
import { AudioVisualizer } from './AudioVisualizer';

interface SettingsViewProps {
  settings: PortalSettings;
  theme: ThemeSettings;
  transportStatus: TransportStatus;
  probing: boolean;
  soundscape: AmbientSoundscapeId;
  ambientVolume: number;
  onProbeTransport: () => void;
  onUpdateSettings: (next: PortalSettings) => void;
  onUpdateTheme: (next: ThemeSettings) => void;
  onChangeSoundscape: (next: AmbientSoundscapeId) => void;
  onChangeAmbientVolume: (vol: number) => void;
}

const CLOAK_OPTIONS: Array<{ value: TabCloakPreset; label: string }> = [
  { value: 'default', label: 'Lux Unblocker' },
  { value: 'drive', label: 'Google Drive' },
  { value: 'docs', label: 'Google Docs' },
  { value: 'canvas', label: 'Canvas LMS' },
  { value: 'classroom', label: 'Google Classroom' },
  { value: 'wikipedia', label: 'Wikipedia' },
  { value: 'khan', label: 'Khan Academy' },
];

const PROXY_ENGINES: Array<{ value: ProxyEngineType; label: string }> = [
  { value: 'cors-rewriter', label: 'Auto Relay' },
  { value: 'scramjet', label: 'Scramjet' },
  { value: 'ultraviolet', label: 'Ultraviolet' },
  { value: 'custom', label: 'Custom' },
];

const SEARCH_ENGINES: Array<{ value: SearchEngineType; label: string }> = [
  { value: 'duckduckgo', label: 'DuckDuckGo' },
  { value: 'google', label: 'Google' },
  { value: 'brave', label: 'Brave' },
];

const THEME_MODES: Array<{ value: ThemeMode; label: string; icon: typeof Moon }> = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'Auto', icon: Monitor },
];

const GLASS_LEVELS: Array<{ value: GlassIntensity; label: string }> = [
  { value: 'subtle', label: 'Subtle' },
  { value: 'frosted', label: 'Frosted' },
  { value: 'ultra', label: 'Ultra' },
];

const VISUALIZER_MODES: Array<{ value: VisualizerMode; label: string }> = [
  { value: 'spectrum', label: 'Spectrum' },
  { value: 'wave', label: 'Wave' },
  { value: 'radial', label: 'Radial' },
  { value: 'bars', label: 'Bars' },
];

const CAT_PACES: Array<{ value: PixelCatPace; label: string; hint: string }> = [
  { value: 'chill', label: 'Chill', hint: '95 px/s' },
  { value: 'classic', label: 'Classic', hint: '140 px/s' },
  { value: 'brisk', label: 'Brisk', hint: '205 px/s' },
];

const CAT_SIZES: Array<{ value: PixelCatSize; label: string }> = [
  { value: 'sm', label: 'Compact (52px)' },
  { value: 'md', label: 'Standard (68px)' },
  { value: 'lg', label: 'Large (84px)' },
];

const CAT_IDLE_STYLES: Array<{ value: PixelCatIdleStyle; label: string }> = [
  { value: 'playful', label: 'Playful (Blink / Groom / Sit)' },
  { value: 'loaf', label: 'Cozy Loaf' },
];

const WAVE_STYLES: Array<{ value: WaveStyle; label: string; detail: string }> = [
  { value: 'cartoony', label: 'Cartoony Silk', detail: 'Layered twilight curves' },
  { value: 'neon-ribbon', label: 'Neon Ribbons', detail: 'Luminous satin waves' },
  { value: 'rolling-tide', label: 'Rolling Tide', detail: 'Smooth ocean swells' },
  { value: 'minimal', label: 'Pure Minimal', detail: 'Clean ambient canvas' },
];

const WAVE_SPEEDS: Array<{ value: WaveSpeed; label: string }> = [
  { value: 'still', label: 'Still' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'lively', label: 'Lively' },
];

const CORNER_STYLES: Array<{ value: CornerStyle; label: string }> = [
  { value: 'sharp', label: 'Crisp' },
  { value: 'rounded', label: 'Smooth' },
  { value: 'pill', label: 'Soft Pill' },
];

function getStatusDotClass(state: EndpointHealthState, isProbing = false): string {
  if (isProbing || state === 'testing') return 'bg-[var(--lux-muted)] opacity-75';
  if (state === 'connected' || state === 'fast' || state === 'ready') {
    return 'bg-[var(--lux-accent)]';
  }
  if (state === 'slow') return 'bg-amber-400';
  return 'bg-[var(--lux-muted)]';
}

function PixelCatPreviewCanvas({
  reelMode,
}: {
  reelMode: 'all' | 'walk' | 'groom' | 'loaf';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameLabelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const getSeq = (): number[] => {
      if (reelMode === 'walk') return [18, 19, 20, 21, 26, 27, 28, 29];
      if (reelMode === 'groom') return [0, 1, 4, 5, 6, 14, 15, 16, 17];
      if (reelMode === 'loaf') return [10, 11, 12, 13];
      return Array.from({ length: PIXEL_CAT_FRAME_COUNT }, (_, idx) => idx);
    };

    const seq = getSeq();
    let step = 0;

    const renderCurrent = () => {
      const idx = seq[step % seq.length];
      if (frameLabelRef.current) {
        frameLabelRef.current.textContent = String(idx + 1).padStart(2, '0');
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawPixelCatFrameToCanvas(ctx, idx, canvas.width, false, PURPLE_BLACK_CAT_PALETTE);
    };

    renderCurrent();
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      step = (step + 1) % seq.length;
      renderCurrent();
    }, 210);

    return () => window.clearInterval(timer);
  }, [reelMode]);

  return (
    <div className="rounded-xl p-3 lux-input-field border border-[var(--lux-border)] flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-20 h-20 rounded-xl bg-[#0b0616] border border-purple-500/35 flex items-center justify-center shrink-0">
          <canvas
            ref={canvasRef}
            width={72}
            height={72}
            style={{ width: 72, height: 72, imageRendering: 'pixelated' }}
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--lux-text)]">
            Purple &amp; Black 8-Bit Sprite
          </p>
          <p className="text-[11px] font-mono-tabular text-[var(--lux-muted)] mt-0.5">
            Frame <span ref={frameLabelRef}>01</span> / {PIXEL_CAT_FRAME_COUNT}
          </p>
          <p className="text-[10.5px] text-[var(--lux-muted)] mt-0.5">
            Pixel-drawn idle, groom, loaf &amp; 4-way walk cycles
          </p>
        </div>
      </div>
    </div>
  );
}

export function SettingsView({
  settings,
  theme,
  transportStatus,
  probing,
  soundscape,
  ambientVolume,
  onProbeTransport,
  onUpdateSettings,
  onUpdateTheme,
  onChangeSoundscape,
  onChangeAmbientVolume,
}: SettingsViewProps) {
  const [catPreviewReel, setCatPreviewReel] = useState<'all' | 'walk' | 'groom' | 'loaf'>('all');

  const update = <K extends keyof PortalSettings>(key: K, value: PortalSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleCustomColorChange = (
    field: 'bgColor' | 'surfaceColor' | 'accentColor',
    value: string,
  ) => {
    onUpdateTheme({
      ...theme,
      presetId: 'custom',
      [field]: value,
    });
  };

  const renderPresetGrid = (
    title: string,
    presets: typeof THEME_PRESETS,
  ) => (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--lux-muted)]">
        {title}
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {presets.map((preset) => {
          const active = theme.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => onUpdateTheme(getPresetThemeSettings(preset.id, theme))}
              className={`rounded-xl p-3 text-left transition-all cursor-pointer border backdrop-blur-xl ${
                active
                  ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] shadow-[0_0_24px_-8px_var(--lux-glow)]'
                  : 'bg-[var(--lux-input-bg)] border-[var(--lux-border)] hover:border-[var(--lux-border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: preset.bgColor }}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--lux-border-strong)]"
                  />
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: preset.surfaceColor }}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--lux-border-strong)]"
                  />
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: preset.accentColor }}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--lux-border-strong)]"
                  />
                </div>
                {active && <Check className="w-3.5 h-3.5 lux-accent-text" />}
              </div>
              <p className="text-xs font-semibold text-[var(--lux-text)] truncate">
                {preset.name}
              </p>
              <p className="text-[11px] text-[var(--lux-muted)] truncate mt-0.5">
                {preset.tagline}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      aria-label="Lux Unblocker Settings"
      className="lux-enter flex-1 w-full max-w-[920px] mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-10 flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--lux-text)]">
            Customization Studio
          </h2>
          <p className="text-xs sm:text-sm text-[var(--lux-muted)] mt-1">
            Personalize your 8-bit pixel cat companion, cartoony horizon waves, frosted themes, audio visualizers, and proxy routing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
          className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Proxy Defaults</span>
        </button>
      </div>

      {/* Card 1: 8-Bit Purple & Black Cat Companion Studio */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cat className="w-4 h-4 lux-accent-text shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                8-Bit Purple &amp; Black Cat Companion (30 Frames)
              </h3>
              <p className="text-[11px] text-[var(--lux-muted)]">
                Pixel-drawn cursor follower that strolls after your pointer at a relaxed pace and naps or grooms when still.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={theme.pixelCatEnabled}
            onClick={() =>
              onUpdateTheme({ ...theme, pixelCatEnabled: !theme.pixelCatEnabled })
            }
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer border transition-all ${
              theme.pixelCatEnabled
                ? 'lux-btn-primary'
                : 'lux-input-field text-[var(--lux-muted)]'
            }`}
          >
            {theme.pixelCatEnabled ? 'Companion On' : 'Companion Off'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <PixelCatPreviewCanvas reelMode={catPreviewReel} />

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--lux-muted)]">Preview Cycle</span>
              <div className="inline-flex gap-1 p-1 rounded-xl lux-input-field">
                {(
                  [
                    { id: 'all', label: 'All 30' },
                    { id: 'walk', label: 'Walk' },
                    { id: 'groom', label: 'Groom' },
                    { id: 'loaf', label: 'Loaf' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatPreviewReel(tab.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition-all ${
                      catPreviewReel === tab.id
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--lux-muted)]">Following Pace</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
                {CAT_PACES.map((p) => {
                  const active = theme.pixelCatPace === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateTheme({ ...theme, pixelCatPace: p.value })}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium cursor-pointer transition-all flex flex-col items-center ${
                        active
                          ? 'lux-btn-primary font-semibold'
                          : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                      }`}
                    >
                      <span>{p.label}</span>
                      <span className="text-[9.5px] opacity-75 font-mono-tabular">{p.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--lux-border)]">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Cat Size</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
              {CAT_SIZES.map((s) => {
                const active = theme.pixelCatSize === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, pixelCatSize: s.value })}
                    className={`rounded-lg px-2 py-2 text-[11px] font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {s.label.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Idle Personality</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl lux-input-field">
              {CAT_IDLE_STYLES.map((st) => {
                const active = theme.pixelCatIdleStyle === st.value;
                return (
                  <button
                    key={st.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, pixelCatIdleStyle: st.value })}
                    className={`rounded-lg px-2.5 py-2 text-[11px] font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Cartoony Waves, Starlight FX & Corner Geometry */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Waves className="w-4 h-4 lux-accent-text shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                Cartoony Horizon Waves, Starlight &amp; Corners
              </h3>
              <p className="text-[11px] text-[var(--lux-muted)]">
                Shape the layered backdrop curves, drift speed, floating sparks, and card geometry.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WAVE_STYLES.map((ws) => {
            const active = theme.waveStyle === ws.value;
            return (
              <button
                key={ws.value}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateTheme({ ...theme, waveStyle: ws.value })}
                className={`rounded-xl p-3 text-left transition-all cursor-pointer border ${
                  active
                    ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] shadow-[0_0_20px_-8px_var(--lux-glow)]'
                    : 'lux-input-field hover:border-[var(--lux-border-strong)]'
                }`}
              >
                <p className="text-xs font-semibold text-[var(--lux-text)]">{ws.label}</p>
                <p className="text-[10.5px] text-[var(--lux-muted)] mt-0.5">{ws.detail}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Wave Flow Speed</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
              {WAVE_SPEEDS.map((sp) => {
                const active = theme.waveSpeed === sp.value;
                return (
                  <button
                    key={sp.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, waveSpeed: sp.value })}
                    className={`rounded-lg px-2 py-2 text-[11px] font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {sp.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Corner Geometry</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
              {CORNER_STYLES.map((cs) => {
                const active = theme.cornerStyle === cs.value;
                return (
                  <button
                    key={cs.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, cornerStyle: cs.value })}
                    className={`rounded-lg px-2 py-2 text-[11px] font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {cs.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Ambient Layers</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={theme.showConstellation}
                onClick={() =>
                  onUpdateTheme({ ...theme, showConstellation: !theme.showConstellation })
                }
                className={`h-[40px] rounded-xl px-2.5 border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  theme.showConstellation
                    ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)]'
                    : 'lux-input-field text-[var(--lux-muted)]'
                }`}
              >
                <Layers className="w-3 h-3 lux-accent-text" />
                <span>Stars</span>
              </button>

              <button
                type="button"
                aria-pressed={theme.showBokehSparks}
                onClick={() =>
                  onUpdateTheme({ ...theme, showBokehSparks: !theme.showBokehSparks })
                }
                className={`h-[40px] rounded-xl px-2.5 border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  theme.showBokehSparks
                    ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)]'
                    : 'lux-input-field text-[var(--lux-muted)]'
                }`}
              >
                <Sparkles className="w-3 h-3 lux-accent-text" />
                <span>Sparks</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Dual-Mode Appearance & Frosted Glassmorphism */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Palette className="w-4 h-4 lux-accent-text shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                Appearance &amp; Frosted Glassmorphism
              </h3>
              <p className="text-[11px] text-[var(--lux-muted)]">
                Switch between Obsidian Dark and Quartz Light with customizable blur depth.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateTheme(DEFAULT_THEME_SETTINGS)}
            className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Theme</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Theme Mode</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
              {THEME_MODES.map((m) => {
                const Icon = m.icon;
                const active = theme.mode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const nextPreset =
                        m.value === 'light' &&
                        theme.presetId !== 'alabaster-quartz' &&
                        theme.presetId !== 'pearl-lilac' &&
                        theme.presetId !== 'glacier-mist'
                          ? getPresetThemeSettings('alabaster-quartz', theme)
                          : m.value === 'dark' &&
                              (theme.presetId === 'alabaster-quartz' ||
                                theme.presetId === 'pearl-lilac' ||
                                theme.presetId === 'glacier-mist')
                            ? getPresetThemeSettings('arctic-frost', theme)
                            : { ...theme, mode: m.value };
                      onUpdateTheme({ ...nextPreset, mode: m.value });
                    }}
                    className={`rounded-lg px-2 py-2 text-[11px] font-medium cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{m.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Glass Depth</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl lux-input-field">
              {GLASS_LEVELS.map((g) => {
                const active = theme.glassIntensity === g.value;
                return (
                  <button
                    key={g.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, glassIntensity: g.value })}
                    className={`rounded-lg px-2 py-2 text-[11px] font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--lux-muted)]">Motion Engine</span>
            <button
              type="button"
              aria-pressed={theme.smoothTransitions}
              onClick={() =>
                onUpdateTheme({ ...theme, smoothTransitions: !theme.smoothTransitions })
              }
              className={`h-[42px] rounded-xl px-3.5 border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                theme.smoothTransitions
                  ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)]'
                  : 'lux-input-field text-[var(--lux-muted)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5 lux-accent-text" />
                <span>Smooth Transitions</span>
              </span>
              <span className="font-mono-tabular text-[11px] uppercase">
                {theme.smoothTransitions ? 'On' : 'Instant'}
              </span>
            </button>
          </div>
        </div>

        {renderPresetGrid('Dark Obsidian Presets', THEME_PRESETS)}
        {renderPresetGrid('Light Quartz Presets', LIGHT_THEME_PRESETS)}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[var(--lux-border)]">
          {(
            [
              { id: 'theme-bg-picker', key: 'bgColor', label: 'Background' },
              { id: 'theme-surface-picker', key: 'surfaceColor', label: 'Surface Glass' },
              { id: 'theme-accent-picker', key: 'accentColor', label: 'Accent Glow' },
            ] as const
          ).map((picker) => (
            <label
              key={picker.key}
              htmlFor={picker.id}
              className="rounded-xl px-3 py-2 lux-input-field flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--lux-border-strong)] transition-colors"
            >
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-[var(--lux-muted)]">
                  {picker.label}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--lux-text)] uppercase">
                  {theme[picker.key]}
                </span>
              </div>
              <input
                id={picker.id}
                type="color"
                aria-label={`${picker.label} color`}
                value={theme[picker.key]}
                onChange={(e) => handleCustomColorChange(picker.key, e.target.value)}
                className="w-8 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Card 4: 60fps Audio Visualizer & Ambient Focus Studio */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 lux-accent-text shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                60fps Audio Visualizer &amp; Focus Soundscapes
              </h3>
              <p className="text-[11px] text-[var(--lux-muted)]">
                Live reactive frequency bars across the site plus ambient study audio.
              </p>
            </div>
          </div>

          <span className="font-mono-tabular text-[11px] text-[var(--lux-accent)]">
            {theme.visualizerSensitivity.toFixed(2)}x gain
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl lux-input-field">
              {VISUALIZER_MODES.map((m) => {
                const active = theme.visualizerMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateTheme({ ...theme, visualizerMode: m.value })}
                    className={`rounded-lg px-2 py-2 text-xs font-medium cursor-pointer transition-all ${
                      active
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--lux-muted)]">
                <span>Response Sensitivity</span>
                <span className="font-mono-tabular text-[var(--lux-text)]">
                  {Math.round(theme.visualizerSensitivity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.4"
                max="2.5"
                step="0.05"
                value={theme.visualizerSensitivity}
                onChange={(e) =>
                  onUpdateTheme({
                    ...theme,
                    visualizerSensitivity: Number(e.target.value),
                  })
                }
                aria-label="Visualizer sensitivity"
                className="w-full accent-[var(--lux-accent)] cursor-pointer"
              />
            </label>
          </div>

          <div className="rounded-xl p-3 lux-input-field border border-[var(--lux-border)] overflow-hidden">
            <AudioVisualizer
              active
              mode={theme.visualizerMode}
              sensitivity={theme.visualizerSensitivity}
              height={68}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-4 border-t border-[var(--lux-border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--lux-text)]">
              <Headphones className="w-3.5 h-3.5 lux-accent-text" />
              <span>Ambient Focus Soundscape</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
              Volume {Math.round(ambientVolume * 100)}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {AMBIENT_SOUND_PRESETS.map((preset) => {
              const active = soundscape === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeSoundscape(preset.id)}
                  className={`rounded-xl px-3 py-2 text-left transition-all cursor-pointer border ${
                    active
                      ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)]'
                      : 'lux-input-field text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--lux-text)] truncate">
                    {preset.label}
                  </p>
                  <p className="text-[10px] text-[var(--lux-muted)] truncate mt-0.5">
                    {preset.detail}
                  </p>
                </button>
              );
            })}
          </div>

          {soundscape !== 'off' && (
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={ambientVolume}
              onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
              aria-label="Ambient soundscape volume"
              className="w-full accent-[var(--lux-accent)] cursor-pointer"
            />
          )}
        </div>
      </div>

      {/* Card 5: Connection & Diagnostics */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 lux-accent-text" />
            <h3 className="text-sm font-semibold text-[var(--lux-text)]">
              Connection &amp; Diagnostics
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-mono-tabular text-[var(--lux-muted)]">
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${getStatusDotClass(
                  transportStatus.healthState,
                  probing,
                )}`}
              />
              <span>{probing ? 'Testing endpoints...' : transportStatus.modeLabel}</span>
            </span>

            <button
              type="button"
              onClick={onProbeTransport}
              disabled={probing}
              aria-label="Test transport speed"
              className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${probing ? 'animate-spin' : ''}`} />
              <span>Test Speed</span>
            </button>
          </div>
        </div>

        {transportStatus.endpoints.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {transportStatus.endpoints.map((ep) => (
              <div
                key={ep.id}
                className="lux-surface-interactive rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${getStatusDotClass(ep.status)}`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--lux-text)] truncate">
                      {ep.label}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[var(--lux-muted)] truncate">
                      {ep.detail}
                    </p>
                  </div>
                </div>

                <span className="relative z-10 font-mono-tabular text-[11px] text-[var(--lux-text)] shrink-0">
                  {ep.latencyMs !== null
                    ? `${ep.latencyMs}ms`
                    : formatHealthStateLabel(ep.status)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Card 6: Proxy & Transport */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 lux-accent-text" />
          <h3 className="text-sm font-semibold text-[var(--lux-text)]">
            Proxy &amp; Transport
          </h3>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[var(--lux-muted)]">
            Routing Engine
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl lux-input-field">
            {PROXY_ENGINES.map((opt) => {
              const active = settings.proxyEngine === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('proxyEngine', opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-2 text-xs font-medium cursor-pointer transition-all ${
                    active
                      ? 'lux-btn-primary font-semibold'
                      : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--lux-border)]">
          <label
            htmlFor="cors-relay-input"
            className="text-xs font-medium text-[var(--lux-muted)]"
          >
            Primary Relay Endpoint
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CORS_RELAY_PRESETS.map((preset) => {
              const active = settings.corsRelayUrl === preset.template;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => update('corsRelayUrl', preset.template)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    active ? 'lux-btn-primary font-semibold' : 'lux-btn-ghost'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <input
            id="cors-relay-input"
            type="text"
            value={settings.corsRelayUrl}
            onChange={(e) => update('corsRelayUrl', e.target.value)}
            placeholder="/api/proxy?url={url}"
            className="w-full rounded-xl px-3.5 py-2.5 lux-input-field text-xs font-mono-tabular focus:outline-none focus:border-[var(--lux-border-strong)]"
          />
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--lux-border)]">
          <label
            htmlFor="wisp-endpoint-input"
            className="text-xs font-medium text-[var(--lux-muted)]"
          >
            Live Wisp / Bare Endpoint
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WISP_BARE_PRESETS.map((preset) => {
              const active = settings.wispUrl === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => update('wispUrl', preset.url)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    active ? 'lux-btn-primary font-semibold' : 'lux-btn-ghost'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-[var(--lux-muted)] shrink-0" />
            <input
              id="wisp-endpoint-input"
              type="text"
              value={settings.wispUrl}
              onChange={(e) => update('wispUrl', e.target.value)}
              placeholder="wss://..."
              className="w-full rounded-xl px-3.5 py-2.5 lux-input-field text-xs font-mono-tabular focus:outline-none focus:border-[var(--lux-border-strong)]"
            />
          </div>
        </div>

        {settings.proxyEngine === 'custom' && (
          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--lux-border)]">
            <label
              htmlFor="custom-proxy-input"
              className="text-xs font-medium text-[var(--lux-muted)]"
            >
              Custom Proxy URL
            </label>
            <input
              id="custom-proxy-input"
              type="text"
              value={settings.customProxyUrl}
              onChange={(e) => update('customProxyUrl', e.target.value)}
              placeholder="https://proxy.example.com/?url={url}"
              className="w-full rounded-xl px-3.5 py-2.5 lux-input-field text-xs font-mono-tabular focus:outline-none focus:border-[var(--lux-border-strong)]"
            />
          </div>
        )}
      </div>

      {/* Card 7: Search & Tab Cloak */}
      <div className="lux-card rounded-2xl p-5 flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 lux-accent-text" />
            <h3 className="text-sm font-semibold text-[var(--lux-text)]">
              Search Engine
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl lux-input-field">
            {SEARCH_ENGINES.map((opt) => {
              const active = settings.searchEngine === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('searchEngine', opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-2 text-xs font-medium cursor-pointer transition-all ${
                    active
                      ? 'lux-btn-primary font-semibold'
                      : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-4 border-t border-[var(--lux-border)]">
          <div className="flex items-center gap-2">
            <EyeOff className="w-4 h-4 lux-accent-text" />
            <h3 className="text-sm font-semibold text-[var(--lux-text)]">
              Tab Cloak Preset
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl lux-input-field">
            {CLOAK_OPTIONS.map((opt) => {
              const active = settings.tabCloak === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('tabCloak', opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-2 text-xs font-medium cursor-pointer transition-all ${
                    active
                      ? 'lux-btn-primary font-semibold'
                      : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
