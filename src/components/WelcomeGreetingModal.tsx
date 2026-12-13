import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  Clapperboard,
  Disc3,
  EyeOff,
  Gamepad2,
  Globe,
  MessageSquare,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  TAB_CLOAK_META,
  type PortalTab,
  type TabCloakPreset,
} from '../utils/portalLogic';
import {
  THEME_PRESETS,
  getPresetThemeSettings,
  type ThemePresetId,
  type ThemeSettings,
} from '../utils/themes';
import { CutsceneCanvas } from './CutsceneCanvas';
import { LuxCatLogo } from './LuxCatLogo';

export const WELCOME_STORAGE_KEY = 'lux_welcomed_v1';

interface WelcomeGreetingModalProps {
  open: boolean;
  theme: ThemeSettings;
  tabCloak: TabCloakPreset;
  gamesCount: number;
  onSelectTheme: (next: ThemeSettings) => void;
  onSelectTabCloak: (cloak: TabCloakPreset) => void;
  onEnterPortal: (startTab?: PortalTab) => void;
  onDismiss: () => void;
}

const CUTSCENE_DURATION_MS = 4200;

export function WelcomeGreetingModal({
  open,
  theme,
  tabCloak,
  gamesCount,
  onSelectTheme,
  onSelectTabCloak,
  onEnterPortal,
  onDismiss,
}: WelcomeGreetingModalProps) {
  const [phase, setPhase] = useState<'cutscene' | 'welcome'>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'welcome';
    }
    return 'cutscene';
  });
  const [cutsceneCycle, setCutsceneCycle] = useState(0);

  useEffect(() => {
    if (!open) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('welcome');
      return;
    }
    if (phase !== 'cutscene') return;

    const timer = window.setTimeout(() => {
      setPhase('welcome');
    }, CUTSCENE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [open, phase, cutsceneCycle]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (phase === 'cutscene') {
          setPhase('welcome');
        } else {
          onDismiss();
        }
      } else if (phase === 'cutscene' && (ev.key === ' ' || ev.key === 'Enter')) {
        ev.preventDefault();
        setPhase('welcome');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, onDismiss]);

  if (!open) return null;

  const destinations: Array<{
    id: PortalTab;
    icon: typeof Clapperboard;
    title: string;
    detail: string;
  }> = [
    {
      id: 'movies',
      icon: Clapperboard,
      title: 'Cinema & TV',
      detail: '500K+ titles via proxy',
    },
    {
      id: 'games',
      icon: Gamepad2,
      title: `${gamesCount.toLocaleString()}+ Games`,
      detail: 'Arcade & retro ports',
    },
    {
      id: 'music',
      icon: Disc3,
      title: 'Music Dome',
      detail: '3D vinyl stage & mix',
    },
    {
      id: 'browser',
      icon: Globe,
      title: 'Private Browser',
      detail: 'Unblocked web proxy',
    },
    {
      id: 'chat',
      icon: MessageSquare,
      title: 'Chat & DMs',
      detail: 'Live rooms, zero setup',
    },
    {
      id: 'ai',
      icon: Bot,
      title: 'Lux AI',
      detail: 'Built-in study helper',
    },
  ];

  const shortThemeLabels: Record<Exclude<ThemePresetId, 'custom'>, string> = {
    'arctic-frost': 'Violet',
    'obsidian-void': 'Platinum',
    'crimson-noir': 'Crimson',
    'neon-violet': 'Amethyst',
    'frost-monochrome': 'Indigo',
    'alabaster-quartz': 'Quartz',
    'glacier-mist': 'Glacier',
    'pearl-lilac': 'Pearl',
  };

  const cloakOptions: Array<{ id: TabCloakPreset; label: string }> = [
    { id: 'default', label: 'Default' },
    { id: 'drive', label: 'Drive' },
    { id: 'classroom', label: 'Classroom' },
    { id: 'docs', label: 'Docs' },
  ];

  const replayCutscene = () => {
    setCutsceneCycle((c) => c + 1);
    setPhase('cutscene');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-phase={phase}
      aria-labelledby={phase === 'cutscene' ? 'cutscene-brand-title' : 'welcome-greeting-title'}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        phase === 'cutscene' ? 'bg-[#020207]' : 'bg-[#030309]/85 backdrop-blur-xl'
      }`}
    >
      <AnimatePresence initial={false}>
        {phase === 'cutscene' ? (
          <motion.div
            key={`cutscene-${cutsceneCycle}`}
            data-testid="welcome-cutscene"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }}
            className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden select-none"
          >
            <CutsceneCanvas cycle={cutsceneCycle} durationMs={CUTSCENE_DURATION_MS} />

            {/* Act 1 Anamorphic Horizon Flare Line */}
            <div
              aria-hidden="true"
              className="lux-cutscene-horizon pointer-events-none absolute inset-x-[8%] top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-white/90 to-transparent"
            />

            {/* Subtle Orbital Hairline Frame */}
            <div
              aria-hidden="true"
              className="lux-cutscene-ring pointer-events-none absolute w-[330px] h-[330px] sm:w-[460px] sm:h-[460px] rounded-full border border-white/[0.16]"
              style={{
                boxShadow:
                  '0 0 80px -16px var(--lux-glow), inset 0 0 60px -22px var(--lux-glow)',
              }}
            />

            {/* Top Studio Signature Caption */}
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.38em', y: -6 }}
              animate={{ opacity: 0.78, letterSpacing: '0.32em', y: 0 }}
              transition={{ duration: 0.85, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute top-8 left-1/2 -translate-x-1/2 z-10 text-[10px] sm:text-[11px] font-mono-tabular uppercase text-[#E2DCF8]/80 whitespace-nowrap"
            >
              LUX PORTAL · EDITION
            </motion.p>

            {/* Centerpiece Prism Crest + Kinetic Wordmark */}
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex flex-col items-center text-center px-6"
            >
              {/* Multi-layer Faceted Prism + Calligraphic Monogram */}
              <motion.div
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.95, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="relative mb-5 w-28 h-20 rounded-2xl border border-white/25 bg-[#090814]/65 backdrop-blur-xl flex items-center justify-center shadow-[0_0_64px_-8px_rgba(168,85,247,0.72),inset_0_1px_0_rgba(255,255,255,0.28)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-br from-white/30 via-transparent to-[var(--lux-accent)]/40 opacity-60"
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 72"
                  className="relative z-10 w-22 h-14 overflow-visible drop-shadow-[0_0_12px_rgba(233,213,255,0.75)]"
                >
                  <defs>
                    <linearGradient id="cutsceneCrestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="52%" stopColor="#f3e8ff" />
                      <stop offset="100%" stopColor="#c084fc" />
                    </linearGradient>
                  </defs>
                  {/* Faceted optical diamond guide */}
                  <polygon
                    points="60,6 104,36 60,66 16,36"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="1"
                  />
                  {/* Ghost ink trail */}
                  <path
                    d="M 16 54 C 22 22, 33 12, 41 12 C 47 12, 34 46, 45 50 C 56 54, 67 30, 73 26 C 77 24, 70 48, 81 48 C 90 48, 97 32, 106 22"
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Primary calligraphic ink draw */}
                  <path
                    d="M 16 54 C 22 22, 33 12, 41 12 C 47 12, 34 46, 45 50 C 56 54, 67 30, 73 26 C 77 24, 70 48, 81 48 C 90 48, 97 32, 106 22"
                    pathLength={1000}
                    fill="none"
                    stroke="url(#cutsceneCrestGrad)"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="lux-ink-stroke"
                    style={
                      {
                        '--draw-delay': '450ms',
                        '--draw-dur': '1100ms',
                      } as React.CSSProperties
                    }
                  />
                </svg>
              </motion.div>

              {/* Kinetic Title Lockup */}
              <motion.h1
                id="cutscene-brand-title"
                initial={{ opacity: 0, y: 12, scale: 0.96, letterSpacing: '0.1em' }}
                animate={{ opacity: 1, y: 0, scale: 1, letterSpacing: '0.015em' }}
                transition={{ duration: 0.95, delay: 1.35, ease: [0.16, 1, 0.3, 1] }}
                className="font-cursive text-[clamp(3rem,7.8vw,5.1rem)] leading-none text-[#F8FAFF] drop-shadow-[0_14px_48px_rgba(168,85,247,0.72)] px-2"
              >
                <span className="lux-cutscene-sheen text-transparent bg-clip-text">
                  Lux Unblocker
                </span>
              </motion.h1>

              {/* Hairline Reveal */}
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.85, delay: 1.95, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 h-px w-52 sm:w-72 origin-center bg-gradient-to-r from-transparent via-white/75 to-transparent"
              />

              {/* Tagline Reveal */}
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 2.25, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 text-xs sm:text-sm text-[#EDE7FF] tracking-wide max-w-sm drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
              >
                One quiet tab for everything blocked.
              </motion.p>
            </motion.div>

            {/* Bottom Skip Button + Razor-Thin Progress Rail */}
            <button
              type="button"
              onClick={() => setPhase('welcome')}
              className="lux-btn-ghost absolute bottom-6 right-6 z-20 rounded-xl px-4 py-2 text-xs font-medium text-white border-white/25 cursor-pointer"
            >
              Skip intro
            </button>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.08] z-20"
            >
              <div
                className="lux-cutscene-progress h-full w-full"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(168,85,247,0.6) 0%, #ffffff 65%, var(--lux-accent) 100%)',
                }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="welcome-stage"
            data-testid="welcome-stage"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="lux-card w-full max-w-[660px] max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-8 flex flex-col gap-5 relative"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full blur-3xl opacity-30"
              style={{
                background:
                  'radial-gradient(circle, var(--lux-accent) 0%, transparent 72%)',
              }}
            />

            {/* Header */}
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <LuxCatLogo variant="compact" showWordmarkText={false} />
                  <h2
                    id="welcome-greeting-title"
                    className="text-3xl sm:text-[34px] font-semibold tracking-tight text-[var(--lux-text)] leading-tight text-balance"
                  >
                    <span className="font-cursive font-normal text-transparent bg-clip-text bg-gradient-to-r from-[var(--lux-text)] via-[#d8b4fe] to-[var(--lux-accent)] pr-1.5">
                      Lux Unblocker
                    </span>
                  </h2>
                </div>
                <p className="text-xs sm:text-[13.5px] text-[var(--lux-muted)] leading-relaxed max-w-lg">
                  Movies, music, arcade games, chat rooms, and a private browser. Everything tunnels through Lux so school filters stay out of your way.
                </p>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close welcome screen"
                className="lux-btn-ghost w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Destination Launcher Grid */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {destinations.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEnterPortal(item.id)}
                    className="lux-surface-interactive rounded-xl p-3 text-left flex items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0 text-[var(--lux-accent)]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F8FAFF] group-hover:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#9E99B8] truncate mt-0.5">
                        {item.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Atmosphere + Tab Cloak Controls */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.08]">
              <div className="flex flex-col gap-2">
                <span className="text-[11.5px] font-medium text-[#D6D2EC]">
                  Atmosphere
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {THEME_PRESETS.map((preset) => {
                    const active = theme.presetId === (preset.id as ThemePresetId);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectTheme(getPresetThemeSettings(preset.id))}
                        className={`rounded-lg px-2.5 py-1.5 text-left transition-all cursor-pointer border flex items-center gap-1.5 ${
                          active
                            ? 'bg-white/[0.14] border-white/40 text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B5B2CC] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: preset.accentColor }}
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                        />
                        <span className="text-[11px] font-medium whitespace-nowrap">
                          {shortThemeLabels[preset.id] ?? preset.name.split(' ').pop()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#D6D2EC]">
                    <EyeOff className="w-3.5 h-3.5 lux-accent-text" />
                    <span>Tab disguise</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[#9E99B8] truncate">
                    {TAB_CLOAK_META[tabCloak]?.title || 'Lux Unblocker'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cloakOptions.map((opt) => {
                    const active = tabCloak === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectTabCloak(opt.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer border whitespace-nowrap ${
                          active
                            ? 'bg-white/[0.14] border-white/40 text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B5B2CC] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
              <div className="flex items-center gap-3 text-[11px] text-[#A8A3C2] font-mono-tabular">
                <button
                  type="button"
                  onClick={replayCutscene}
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 lux-accent-text" />
                  <span>Replay intro</span>
                </button>
                <span aria-hidden="true">·</span>
                <span>Shift+Esc Panic</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Ctrl+K Jump</span>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onDismiss}
                  className="lux-btn-ghost rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => onEnterPortal()}
                  className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span>Enter Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
