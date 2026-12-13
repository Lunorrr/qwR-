import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Clapperboard,
  Command,
  Disc3,
  Film,
  Gamepad2,
  Globe,
  MessageSquare,
  Monitor,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { CatalogGame } from '../utils/gamesCatalog';
import { useMusicPlayer } from '../utils/musicContext';
import type { AppItem, PortalTab, QuickTile } from '../utils/portalLogic';
import type { VisualizerMode } from '../utils/themes';
import { AudioVisualizer } from './AudioVisualizer';
import { LuxCatLogo } from './LuxCatLogo';

interface HomeViewProps {
  tiles: QuickTile[];
  gamesCount: number;
  games?: CatalogGame[];
  apps?: AppItem[];
  visualizerMode?: VisualizerMode;
  visualizerSensitivity?: number;
  onSubmitSearch: (rawInput: string) => void;
  onLaunchTile: (tile: QuickTile) => void;
  onRemoveTile?: (tileId: string) => void;
  onOpenNewTileModal: () => void;
  onPlayGame?: (game: CatalogGame) => void;
  onOpenApp?: (app: AppItem) => void;
  onOpenGames: () => void;
  onNavigateTab: (tab: PortalTab) => void;
  onOpenCommandPalette: () => void;
  onOpenPromo?: () => void;
}

const HERO_WORDMARK = 'Lux Unblocker';

export function HomeView({
  gamesCount,
  games = [],
  apps = [],
  visualizerMode = 'spectrum',
  visualizerSensitivity = 1.2,
  onSubmitSearch,
  onPlayGame,
  onOpenApp,
  onOpenGames,
  onNavigateTab,
  onOpenCommandPalette,
  onOpenPromo,
}: HomeViewProps) {
  const { currentTrack, activeRelease, isPlaying } = useMusicPlayer();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [dropdownDismissed, setDropdownDismissed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (
        ev.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        ev.preventDefault();
        inputRef.current?.focus();
      } else if (ev.key === 'Escape' && focused) {
        setDropdownDismissed(true);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focused]);

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(ev.target as Node)) {
        setDropdownDismissed(true);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      return { matchedGames: [] as CatalogGame[], matchedApps: [] as AppItem[] };
    }
    const matchedGames: CatalogGame[] = [];
    for (let i = 0; i < games.length; i++) {
      const g = games[i];
      if (g.title.toLowerCase().includes(q)) {
        matchedGames.push(g);
        if (matchedGames.length >= 5) break;
      }
    }
    const matchedApps = apps
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.subtitle.toLowerCase().includes(q),
      )
      .slice(0, 2);

    return { matchedGames, matchedApps };
  }, [query, games, apps]);

  const showDropdown =
    focused &&
    !dropdownDismissed &&
    query.trim().length >= 2 &&
    (suggestions.matchedGames.length > 0 || suggestions.matchedApps.length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (trimmed.toLowerCase() === 'lux://admin') {
      setQuery('');
    }
    setDropdownDismissed(true);
    onSubmitSearch(trimmed);
  };

  const timeString = now
    .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase();
  const dateString = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const quickActions: Array<{
    id: string;
    label: string;
    icon: typeof Gamepad2;
    action: () => void;
  }> = [
    { id: 'games', label: 'Games', icon: Gamepad2, action: () => onNavigateTab('games') },
    { id: 'music', label: 'Music', icon: Disc3, action: () => onNavigateTab('music') },
    { id: 'movies', label: 'Movies', icon: Clapperboard, action: () => onNavigateTab('movies') },
    { id: 'ai', label: 'Lux AI', icon: Bot, action: () => onNavigateTab('ai') },
    { id: 'chat', label: 'Chat', icon: MessageSquare, action: () => onNavigateTab('chat') },
    { id: 'winvm', label: 'VMs', icon: Monitor, action: () => onNavigateTab('winvm') },
  ];

  return (
    <section
      aria-label="Lux Unblocker Home"
      className="relative flex-1 lux-enter flex flex-col items-center justify-center px-5 py-6 md:py-10"
    >
      <div className="relative z-10 w-full max-w-[740px] flex flex-col items-center -mt-2">
        {/* Hand-Drawn 8-Bit Purple & Black Cat + LUX UNBLOCKER Emblem */}
        <LuxCatLogo variant="hero" className="mb-3" />

        {/* Crisp Brush Script Calligraphy Wordmark with Immediate Legibility & Flourish */}
        <div className="relative w-full max-w-[660px] flex flex-col items-center justify-center mb-3 px-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-10 -inset-y-2 rounded-full opacity-55 dark:opacity-75 blur-[46px]"
            style={{
              background:
                'radial-gradient(ellipse 68% 58% at 50% 54%, color-mix(in srgb, var(--lux-accent) 62%, rgba(168, 85, 247, 0.55)), rgba(124, 58, 237, 0.28) 48%, transparent 74%)',
            }}
          />

          <h1
            className="lux-wordmark-write font-cursive relative select-none text-center text-[clamp(2.9rem,7.2vw,5rem)] leading-[1.08] font-normal tracking-[0.012em] text-transparent bg-clip-text bg-gradient-to-r from-[#1f1647] via-[#4c1d95] to-[var(--lux-accent)] dark:from-white dark:via-[#fcf7ff] dark:to-[#e9d5ff] px-3"
          >
            {HERO_WORDMARK}
          </h1>

          <svg
            aria-hidden="true"
            viewBox="0 0 420 26"
            className="w-[230px] sm:w-[300px] h-auto overflow-visible -mt-1 pointer-events-none select-none"
          >
            <defs>
              <linearGradient id="luxFlourishGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(124,58,237,0.22)" />
                <stop offset="45%" stopColor="var(--lux-accent)" />
                <stop offset="85%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>
            <path
              d="M 12 16 C 120 4, 290 6, 408 14"
              pathLength={1000}
              fill="none"
              stroke="url(#luxFlourishGrad)"
              strokeWidth="3.2"
              strokeLinecap="round"
              className="lux-ink-stroke lux-wordmark-flourish"
              style={
                {
                  '--draw-delay': '180ms',
                  '--draw-dur': '580ms',
                } as React.CSSProperties
              }
            />
          </svg>
        </div>

        {/* Sleek Frosted Command Bar */}
        <div ref={searchBoxRef} className="relative w-full max-w-[540px] mb-3.5">
          <form
            onSubmit={handleSubmit}
            className="lux-search-glow w-full h-11 rounded-2xl pl-4 pr-1.5 flex items-center gap-3"
          >
            <Search className="w-4 h-4 text-[var(--lux-muted)] shrink-0" />

            <label htmlFor="hero-search-input" className="sr-only">
              Search {gamesCount.toLocaleString()}+ games, apps, or any website URL
            </label>

            <input
              ref={inputRef}
              id="hero-search-input"
              type="text"
              autoComplete="off"
              value={query}
              onFocus={() => {
                setFocused(true);
                setDropdownDismissed(false);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownDismissed(false);
              }}
              placeholder="Search anything..."
              className="relative z-10 w-full bg-transparent text-[13.5px] text-[var(--lux-text)] placeholder:text-[var(--lux-muted)] focus:outline-none py-0.5"
            />

            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Command Palette (Ctrl/Cmd + K)"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tabular text-[var(--lux-muted)] hover:text-[var(--lux-text)] border border-[var(--lux-border)] rounded-lg select-none cursor-pointer transition-colors whitespace-nowrap shrink-0 bg-black/[0.03] dark:bg-white/[0.03]"
            >
              <Command className="w-2.5 h-2.5" />
              <span>K</span>
            </button>

            <button
              type="submit"
              aria-label="Submit search or URL"
              className="w-8 h-8 rounded-xl bg-[var(--lux-accent-soft)] hover:bg-[var(--lux-accent)] hover:text-[var(--lux-accent-fg)] border border-[var(--lux-border)] hover:border-[var(--lux-border-strong)] text-[var(--lux-text)] flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)]"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {showDropdown && (
            <div
              role="listbox"
              aria-label="Instant launch suggestions"
              className="lux-command-dropdown absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-2xl p-2 flex flex-col gap-0.5 max-h-[320px] overflow-y-auto"
            >
              {suggestions.matchedGames.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setDropdownDismissed(true);
                    setQuery('');
                    if (onPlayGame) onPlayGame(g);
                    else onOpenGames();
                  }}
                  className="w-full rounded-xl px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Gamepad2 className="w-4 h-4 lux-accent-text shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-[var(--lux-text)] truncate">
                        {g.title}
                      </span>
                      <span className="block text-[11px] text-[var(--lux-muted)] truncate">
                        {g.category}
                        {g.author ? ` · ${g.author}` : ''}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--lux-muted)] group-hover:text-[var(--lux-text)] shrink-0">
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play</span>
                  </span>
                </button>
              ))}

              {suggestions.matchedApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setDropdownDismissed(true);
                    setQuery('');
                    if (onOpenApp) onOpenApp(app);
                    else onSubmitSearch(app.url);
                  }}
                  className="w-full rounded-xl px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Globe className="w-4 h-4 text-[var(--lux-muted)] shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-[var(--lux-text)] truncate">
                        {app.title}
                      </span>
                      <span className="block text-[11px] text-[var(--lux-muted)] truncate">
                        {app.subtitle}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10.5px] text-[var(--lux-muted)] shrink-0">
                    App
                  </span>
                </button>
              ))}

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setDropdownDismissed(true);
                  onSubmitSearch(query.trim());
                }}
                className="w-full rounded-xl px-3 py-2 mt-0.5 border-t border-[var(--lux-border)] flex items-center justify-between gap-3 text-left hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[var(--lux-muted)] shrink-0" />
                  <span className="text-xs text-[var(--lux-muted)] truncate">
                    Search web or open <strong className="text-[var(--lux-text)]">&ldquo;{query.trim()}&rdquo;</strong>
                  </span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--lux-muted)] shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Single Sleek Row of Dual-Mode Frosted Glass Quick Actions */}
        <nav
          aria-label="Quick Launch Dock"
          className="flex flex-wrap items-center justify-center gap-2"
        >
          {quickActions.map(({ id, label, icon: Icon, action }) => (
            <button
              key={id}
              type="button"
              onClick={action}
              className="lux-btn-ghost group inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Icon className="w-3.5 h-3.5 text-[var(--lux-muted)] group-hover:text-[var(--lux-accent)] transition-colors shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* Subtle Instant Prompt Bar */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[var(--lux-muted)]">
          <span className="select-none mr-1 opacity-75">Try:</span>
          {[
            { label: 'youtube.com', onClick: () => onSubmitSearch('https://www.youtube.com') },
            { label: 'GTA III', onClick: () => { setQuery('GTA'); setFocused(true); inputRef.current?.focus(); } },
            { label: '500K+ Cinema', onClick: () => onNavigateTab('movies') },
            { label: '3D Music Dome', onClick: () => onNavigateTab('music') },
          ].map((tip) => (
            <button
              key={tip.label}
              type="button"
              onClick={tip.onClick}
              className="rounded-lg px-2 py-0.5 border border-[var(--lux-border)] bg-[var(--lux-input-bg)] hover:border-[var(--lux-border-strong)] hover:text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {tip.label}
            </button>
          ))}
        </div>

        {/* Subtle Live Equalizer Strip When Audio Is Playing */}
        {currentTrack && (
          <button
            type="button"
            onClick={() => onNavigateTab('music')}
            className="mt-4 w-full max-w-[440px] lux-surface-interactive rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 cursor-pointer text-left"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider lux-accent-text">
                {isPlaying ? 'Now Playing' : 'Paused Deck'}
              </p>
              <p className="text-xs font-semibold text-[var(--lux-text)] truncate">
                {currentTrack.title}
                {activeRelease?.artist ? ` · ${activeRelease.artist}` : ''}
              </p>
            </div>
            <div className="w-24 shrink-0">
              <AudioVisualizer
                mode={visualizerMode}
                sensitivity={visualizerSensitivity}
                height={26}
              />
            </div>
          </button>
        )}
      </div>

      {/* Asymmetric Portal Spotlight & 60 FPS Motion Promo Showcase */}
      <div className="relative z-10 w-full max-w-[940px] mt-6 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
        {/* Featured Motion Promo Showcase (7 cols) */}
        <div className="md:col-span-7 lux-tactile-deck rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-[10.5px] font-mono-tabular uppercase tracking-[0.14em] lux-accent-text font-semibold">
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span>60 FPS Motion Showreel</span>
              </div>
              <h2 className="text-lg sm:text-[19px] font-bold tracking-tight text-[var(--lux-text)] leading-snug text-balance">
                Watch Lux Unblocker in Action
              </h2>
              <p className="text-xs text-[var(--lux-muted)] leading-relaxed">
                Automated bot tour at 60 fps with cursor-lock slow-mo suspense and the 2:30 bass-boosted drop across Cinema, Arcade, and Music Dome.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenPromo}
              aria-label="Play 60 FPS Promo Showreel"
              className="sm:col-span-5 group relative aspect-video w-full rounded-xl overflow-hidden border border-[var(--lux-border-strong)] bg-gradient-to-br from-[#1b0f35] via-[#090612] to-[#040308] shadow-lg cursor-pointer"
            >
              <video
                src="/assets/lux_promo_60fps.mp4"
                muted
                autoPlay
                loop
                playsInline
                preload="metadata"
                className="w-full h-full object-cover block opacity-90 group-hover:opacity-100 group-hover:scale-[1.03] transition-all duration-300"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="w-9 h-9 rounded-full bg-white/95 text-[#090612] shadow-[0_8px_24px_rgba(168,85,247,0.6)] flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[var(--lux-border)]">
            <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
              1280×720 · 60 FPS · Bass-Boosted Edit
            </span>
            <div className="flex items-center gap-2">
              {onOpenPromo && (
                <button
                  type="button"
                  onClick={onOpenPromo}
                  className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Watch Promo Reel</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Stack: Cinema + Arcade Highlights (5 cols) */}
        <div className="md:col-span-5 flex flex-col justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('movies')}
            className="lux-surface-interactive flex-1 rounded-2xl p-4 text-left flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div className="min-w-0 flex flex-col gap-1">
              <span className="text-[10.5px] font-mono-tabular uppercase tracking-[0.12em] text-[#e50914] font-semibold">
                Lux Cinema
              </span>
              <h3 className="text-sm font-bold text-[var(--lux-text)] truncate">
                500,000+ Films &amp; Series
              </h3>
              <p className="text-xs text-[var(--lux-muted)] line-clamp-1">
                Official trailers, 3D concave dome, and HD mirrors.
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[var(--lux-accent-soft)] text-[var(--lux-accent)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Clapperboard className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('games')}
            className="lux-surface-interactive flex-1 rounded-2xl p-4 text-left flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div className="min-w-0 flex flex-col gap-1">
              <span className="text-[10.5px] font-mono-tabular uppercase tracking-[0.12em] lux-accent-text font-semibold">
                Arcade &amp; Windows VM
              </span>
              <h3 className="text-sm font-bold text-[var(--lux-text)] truncate">
                {gamesCount.toLocaleString()}+ Playable Titles
              </h3>
              <p className="text-xs text-[var(--lux-muted)] line-clamp-1">
                GTA III WebAssembly port, retro consoles &amp; x86 VM.
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[var(--lux-accent-soft)] text-[var(--lux-accent)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Sparkles className="w-4 h-4" />
            </span>
          </button>
        </div>
      </div>

      {/* Subtle Unboxed Time & Catalog Counter */}
      <div
        aria-label="Current Local Time"
        className="absolute bottom-4 right-5 hidden sm:flex items-center gap-2 text-[11px] text-[var(--lux-muted)] tabular-nums select-none"
      >
        <span>{timeString}</span>
        <span aria-hidden="true">·</span>
        <span>{dateString}</span>
        <span aria-hidden="true">·</span>
        <span>{gamesCount.toLocaleString()}+ games</span>
      </div>
    </section>
  );
}
