import React, { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Disc3,
  LayoutGrid,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type MusicCatalogItem, type MusicSourceMode } from '../utils/clientMusicEngine';
import { useMusicPlayer } from '../utils/musicContext';
import type { VisualizerMode } from '../utils/themes';
import { AudioVisualizer } from './AudioVisualizer';
import { ConcaveDomeGrid, type ConcaveDomeItem } from './ConcaveDomeGrid';

export type { MusicCatalogItem, MusicTrackItem, ResolvedMusicRelease } from '../utils/clientMusicEngine';

interface MusicViewProps {
  visualizerMode?: VisualizerMode;
  visualizerSensitivity?: number;
  onChangeVisualizerMode?: (mode: VisualizerMode) => void;
}

const MUSIC_SOURCES = [
  { id: 'popular', label: 'Popular' },
  { id: 'trending', label: 'Trending' },
  { id: 'archive', label: 'Archive' },
] as const;

const VISUALIZER_MODES: Array<{ id: VisualizerMode; label: string }> = [
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'wave', label: 'Wave' },
  { id: 'radial', label: 'Radial' },
  { id: 'bars', label: 'Bars' },
];

function toDomeMusicItem(m: MusicCatalogItem): ConcaveDomeItem {
  return {
    id: m.id,
    title: m.title,
    subtitle: m.artist,
    meta: `${m.artist} · ${m.year}`,
    imageUrl: m.coverUrl,
    description: m.description,
  };
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function AlbumCover({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);

  if (!src || broken) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_25%_20%,rgba(168,85,247,0.42),transparent_55%),linear-gradient(145deg,#2a1052_0%,#110824_55%,#05040a_100%)] p-4 text-center ${className}`}
      >
        <Disc3 className="w-9 h-9 text-purple-300 opacity-90 drop-shadow-[0_0_14px_rgba(168,85,247,0.75)]" />
        <span className="text-xs font-semibold text-white line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={className}
    />
  );
}

export function MusicView({
  visualizerMode = 'spectrum',
  visualizerSensitivity = 1.2,
  onChangeVisualizerMode,
}: MusicViewProps) {
  const {
    sourceMode,
    setSourceMode,
    submittedQuery,
    setSubmittedQuery,
    catalog,
    loadingCatalog,
    activeRelease,
    currentTrack,
    trackIndex,
    loadingRelease,
    musicError,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    muted,
    shuffleMode,
    repeatMode,
    setVolume,
    setMuted,
    setShuffleMode,
    setRepeatMode,
    playRelease,
    playDirectRelease,
    selectTrackIndex,
    stepTrack,
    togglePlayPause,
    seekTo,
    closePlayer,
    playRandomPick,
  } = useMusicPlayer();

  const [viewMode, setViewMode] = useState<'dome' | 'grid'>('dome');
  const [localVisMode, setLocalVisMode] = useState<VisualizerMode>(visualizerMode);
  const [query, setQuery] = useState(submittedQuery);

  useEffect(() => {
    setLocalVisMode(visualizerMode);
  }, [visualizerMode]);

  const effectiveVisMode = onChangeVisualizerMode ? visualizerMode : localVisMode;

  const handleSelectVisMode = (next: VisualizerMode) => {
    setLocalVisMode(next);
    onChangeVisualizerMode?.(next);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(query.trim());
  };

  return (
    <section
      aria-label="Lux Music 3D Discovery"
      className="lux-enter flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col gap-4"
    >
      {/* Studio Header + Chart Source Tabs + Layout Switcher + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div className="flex items-baseline gap-2.5 shrink-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--lux-text)] flex items-center gap-2 whitespace-nowrap shrink-0">
            <Disc3 className="w-5 h-5 text-[var(--lux-accent)] shrink-0" />
            <span>Music Studio</span>
          </h2>
          <span className="text-xs font-mono-tabular text-[var(--lux-muted)] whitespace-nowrap shrink-0">
            {catalog.length}{' '}
            {sourceMode === 'popular'
              ? 'tracks'
              : sourceMode === 'trending'
                ? 'trending'
                : 'albums'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div
            role="tablist"
            aria-label="Music catalog sources"
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--lux-input-bg)] border border-[var(--lux-border)] backdrop-blur-md shrink-0"
          >
            {MUSIC_SOURCES.map((src) => {
              const active = sourceMode === src.id;
              return (
                <button
                  key={src.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSourceMode(src.id as MusicSourceMode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--lux-accent)] text-[var(--lux-accent-fg)] font-semibold shadow-sm'
                      : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                  }`}
                >
                  {src.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Music display mode"
            className="flex items-center p-0.5 rounded-xl bg-[var(--lux-input-bg)] border border-[var(--lux-border)] backdrop-blur-md shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('dome')}
              aria-pressed={viewMode === 'dome'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'dome'
                  ? 'lux-btn-primary font-semibold'
                  : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>3D Dome</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'lux-btn-primary font-semibold'
                  : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Grid</span>
            </button>
          </div>

          <form
            onSubmit={handleSearch}
            className="lux-search-glow w-full sm:w-[200px] xl:w-[225px] rounded-xl px-2.5 py-1.5 flex items-center gap-2 shrink-0"
          >
            <Search className="w-3.5 h-3.5 text-[var(--lux-muted)] shrink-0" />
            <label htmlFor="music-search-input" className="sr-only">
              Search any song, artist, or album
            </label>
            <input
              id="music-search-input"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim() && submittedQuery) {
                  setSubmittedQuery('');
                }
              }}
              placeholder="Search song or artist..."
              className="w-full min-w-0 bg-transparent text-xs text-[var(--lux-text)] placeholder:text-[var(--lux-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="lux-btn-primary rounded-lg px-2 py-0.5 text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            >
              Find
            </button>
          </form>

          <button
            type="button"
            onClick={playRandomPick}
            disabled={catalog.length === 0 || loadingRelease}
            className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {musicError && (
        <div role="alert" className="lux-card rounded-xl px-4 py-3 text-xs text-rose-500 dark:text-rose-300">
          {musicError}
        </div>
      )}

      {/* Featured Local Promo Drop Deck (instant zero-latency Web Audio spectrum stream) */}
      {(!activeRelease || activeRelease.id !== 'lux-promo-fancy-230') && (
        <div className="lux-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--lux-accent-soft)] border border-[var(--lux-border-strong)] flex items-center justify-center shrink-0">
              <Disc3 className="w-5 h-5 lux-accent-text" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] lux-accent-text font-semibold">
                Featured Promo Deck · 2:30 Drop Edit
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[var(--lux-text)] truncate">
                Fancy (Slow-Mo Suspense &amp; Bass-Boosted Edit) — Iggy Azalea feat. Charli XCX
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              playDirectRelease({
                id: 'lux-promo-fancy-230',
                title: 'Fancy (2:30 Bass-Boosted Promo Edit)',
                artist: 'Iggy Azalea feat. Charli XCX',
                year: '2026 Mix',
                genre: 'Pop / Bass Boost',
                coverUrl: '',
                isFullTrack: true,
                sourceLabel: 'Lux Mastering Deck',
                tracks: [
                  {
                    index: 0,
                    title: 'Fancy — 2:30 Slow-Mo Drop & Bass Boost',
                    length: '0:24',
                    audioUrl: '/assets/lux_fancy_230_mix.mp3',
                    isFullTrack: true,
                  },
                ],
              })
            }
            className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play Promo Mix</span>
          </button>
        </div>
      )}

      {/* Active Frosted Audio Deck with Spinning Vinyl Sleeve & 60fps AudioVisualizer */}
      {activeRelease && currentTrack && (
        <div className="relative lux-tactile-deck rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row gap-5 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--lux-accent)_22%,transparent),transparent_70%)] blur-3xl"
          />
          <button
            type="button"
            aria-label="Close music player deck"
            onClick={closePlayer}
            className="lux-btn-ghost absolute top-3 right-3 z-20 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="relative z-10 flex-1 min-w-0 flex flex-col sm:flex-row gap-5 items-center sm:items-stretch">
            <div className="relative flex items-center shrink-0 pr-5">
              <div
                aria-hidden="true"
                className={`absolute right-0 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[radial-gradient(circle_at_center,#1b172c_0%,#080710_24%,#151224_26%,#06050c_48%,#141122_50%,#030307_100%)] border border-white/15 shadow-2xl flex items-center justify-center transition-transform duration-500 ${
                  isPlaying ? 'translate-x-2 lux-spin-vinyl' : 'translate-x-0'
                }`}
              >
                <span className="w-7 h-7 rounded-full bg-[var(--lux-accent)] border-4 border-[#06050c]" />
              </div>

              <div className="relative z-10 w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden border border-[var(--lux-border)] bg-[#040408] shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
                <AlbumCover
                  src={activeRelease.coverUrl}
                  alt={activeRelease.title}
                  className="w-full h-full object-cover"
                />
                {isBuffering && (
                  <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--lux-accent)]" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 w-full flex flex-col justify-between gap-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--lux-accent)]">
                    <Music2 className="w-3 h-3" />
                    <span>
                      {activeRelease.sourceLabel || 'Full Studio Stream'} · {trackIndex + 1} /{' '}
                      {activeRelease.tracks.length}
                    </span>
                  </span>
                  <h3 className="text-lg sm:text-xl font-bold text-[var(--lux-text)] truncate mt-0.5">
                    {currentTrack.title}
                  </h3>
                  <p className="text-xs text-[var(--lux-muted)] truncate">
                    {activeRelease.artist} — {activeRelease.title}
                  </p>
                </div>

                {/* Custom 60fps Audio Visualizer + Mode Picker */}
                <div className="flex flex-col items-end gap-1.5 shrink-0 w-full sm:w-[220px]">
                  <div className="w-full rounded-xl px-2.5 py-1.5 bg-black/[0.04] dark:bg-black/35 border border-[var(--lux-border)]">
                    <AudioVisualizer
                      mode={effectiveVisMode}
                      sensitivity={visualizerSensitivity}
                      height={48}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <Activity className="w-3 h-3 text-[var(--lux-accent)] mr-0.5" />
                    {VISUALIZER_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectVisMode(m.id)}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular transition-colors cursor-pointer ${
                          effectiveVisMode === m.id
                            ? 'bg-[var(--lux-accent)] text-[var(--lux-accent-fg)] font-semibold'
                            : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Scrubber Bar */}
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)] w-10 text-right">
                  {formatAudioTime(currentTime)}
                </span>
                <input
                  type="range"
                  aria-label="Seek track position"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="lux-slider flex-1"
                />
                <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)] w-10">
                  {duration > 0 ? formatAudioTime(duration) : currentTrack.length || '0:00'}
                </span>
              </div>

              {/* Transport Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Toggle shuffle"
                    onClick={() => setShuffleMode((s) => !s)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                      shuffleMode
                        ? 'border-[var(--lux-accent)] text-[var(--lux-accent)] bg-[var(--lux-accent-soft)]'
                        : 'border-[var(--lux-border)] text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Previous track"
                    onClick={() => stepTrack(-1)}
                    className="lux-btn-ghost w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    onClick={togglePlayPause}
                    className="lux-btn-primary w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label="Next track"
                    onClick={() => stepTrack(1)}
                    className="lux-btn-ghost w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label="Toggle repeat track"
                    onClick={() => setRepeatMode((r) => !r)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                      repeatMode
                        ? 'border-[var(--lux-accent)] text-[var(--lux-accent)] bg-[var(--lux-accent-soft)]'
                        : 'border-[var(--lux-border)] text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    onClick={() => setMuted((m) => !m)}
                    className="text-[var(--lux-muted)] hover:text-[var(--lux-text)] cursor-pointer"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    aria-label="Audio volume"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setVolume(val);
                      if (val > 0 && muted) setMuted(false);
                    }}
                    className="lux-slider w-24"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tracklist Queue */}
          <div className="relative z-10 w-full min-w-0 lg:w-[290px] lg:pr-8 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--lux-border)] pt-3 lg:pt-0 lg:pl-4 flex flex-col gap-1.5 overflow-hidden">
            <div className="flex items-center justify-between text-xs text-[var(--lux-muted)] pr-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--lux-text)] whitespace-nowrap">
                <ListMusic className="w-3.5 h-3.5 text-[var(--lux-accent)] shrink-0" />
                <span>Queue</span>
              </span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">{activeRelease.tracks.length} tracks</span>
            </div>
            <div className="max-h-[126px] overflow-y-auto flex flex-col gap-1">
              {activeRelease.tracks.map((tr, i) => {
                const selected = i === trackIndex;
                return (
                  <button
                    key={`${tr.index}-${tr.title}`}
                    type="button"
                    onClick={() => selectTrackIndex(i)}
                    className={`w-full rounded-xl px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--lux-accent)] text-[var(--lux-accent-fg)] font-semibold'
                        : 'hover:bg-[var(--lux-accent-soft)] text-[var(--lux-text)]'
                    }`}
                  >
                    <span className="truncate flex items-center gap-2 min-w-0">
                      {selected && isPlaying ? (
                        <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                          <span className="w-[2px] h-2 bg-current rounded-sm lux-eq-bar" />
                          <span
                            className="w-[2px] h-3 bg-current rounded-sm lux-eq-bar"
                            style={{ animationDelay: '0.18s' }}
                          />
                        </span>
                      ) : (
                        <span className="font-mono-tabular opacity-75 shrink-0">
                          {(i + 1).toString().padStart(2, '0')}
                        </span>
                      )}
                      <span className="truncate">{tr.title}</span>
                    </span>
                    {tr.length && (
                      <span className="font-mono-tabular text-[11px] opacity-80 shrink-0">
                        {tr.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3D Inverted Concave Album Cover Dome OR Studio Grid */}
      {loadingCatalog ? (
        <div className="h-[600px] rounded-3xl border border-[var(--lux-border)] bg-[var(--lux-glass-bg)] backdrop-blur-xl flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--lux-accent)]" />
          <span className="text-xs font-mono-tabular text-[var(--lux-muted)]">
            Loading Full-Track Music Studio...
          </span>
        </div>
      ) : catalog.length === 0 ? (
        <div className="lux-surface rounded-3xl p-12 text-center flex flex-col items-center gap-3">
          <Disc3 className="w-8 h-8 text-[var(--lux-muted)]" />
          <p className="text-sm text-[var(--lux-muted)]">
            No songs matched &ldquo;{submittedQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSubmittedQuery('');
            }}
            className="lux-btn-ghost rounded-xl px-4 py-2 text-xs cursor-pointer"
          >
            Reset Search
          </button>
        </div>
      ) : viewMode === 'dome' ? (
        <ConcaveDomeGrid
          items={catalog.map(toDomeMusicItem)}
          variant="album"
          activeItemId={activeRelease?.id}
          ariaLabel="Interactive 3D Concave Album Art Dome"
          onSelect={(item) => {
            const matched = catalog.find((m) => m.id === item.id);
            if (matched) void playRelease(matched);
          }}
        />
      ) : (
        <div className="lux-perf-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 pb-8">
          {catalog.map((item) => {
            const selected = activeRelease?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void playRelease(item)}
                className={`group relative flex flex-col text-left rounded-2xl overflow-hidden border transition-all duration-200 cursor-pointer bg-[var(--lux-glass-bg)] backdrop-blur-md ${
                  selected
                    ? 'border-[var(--lux-accent)] shadow-[0_18px_40px_-14px_var(--lux-glow)]'
                    : 'border-[var(--lux-border)] hover:border-[var(--lux-border-strong)] hover:-translate-y-0.5'
                }`}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-[#040a16]">
                  <AlbumCover
                    src={item.coverUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-90 transition-opacity"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[var(--lux-accent)] text-[var(--lux-accent-fg)] flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                </div>
                <div className="p-3 flex flex-col gap-0.5 min-w-0">
                  <p className="text-xs font-semibold text-[var(--lux-text)] truncate">{item.title}</p>
                  <p className="text-[11px] text-[var(--lux-muted)] truncate">
                    {item.artist} · {item.year}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
