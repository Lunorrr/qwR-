import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  fetchMusicCatalogClient,
  resolveMusicStreamClient,
  type MusicCatalogItem,
  type MusicSourceMode,
  type MusicTrackItem,
  type ResolvedMusicRelease,
} from './clientMusicEngine';
import { unwrapStaticImageUrl } from './clientCinemaEngine';
import { isBackendAvailable } from './runtimeEnv';

interface MusicPlayerContextValue {
  sourceMode: MusicSourceMode;
  setSourceMode: (mode: MusicSourceMode) => void;
  submittedQuery: string;
  setSubmittedQuery: (q: string) => void;
  catalog: MusicCatalogItem[];
  loadingCatalog: boolean;
  activeRelease: ResolvedMusicRelease | null;
  currentTrack: MusicTrackItem | null;
  trackIndex: number;
  setTrackIndex: (index: number) => void;
  loadingRelease: boolean;
  musicError: string | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffleMode: boolean;
  repeatMode: boolean;
  setVolume: (v: number) => void;
  setMuted: (m: boolean | ((prev: boolean) => boolean)) => void;
  setShuffleMode: (s: boolean | ((prev: boolean) => boolean)) => void;
  setRepeatMode: (r: boolean | ((prev: boolean) => boolean)) => void;
  playRelease: (album: MusicCatalogItem) => Promise<void>;
  playDirectRelease: (release: ResolvedMusicRelease) => void;
  selectTrackIndex: (idx: number) => void;
  stepTrack: (delta: -1 | 1) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  closePlayer: () => void;
  playRandomPick: () => void;
  getFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function MusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const [sourceMode, setSourceMode] = useState<MusicSourceMode>('popular');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [catalog, setCatalog] = useState<MusicCatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [activeRelease, setActiveRelease] = useState<ResolvedMusicRelease | null>(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [loadingRelease, setLoadingRelease] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffleMode, setShuffleMode] = useState(false);
  const [repeatMode, setRepeatMode] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceConnectedRef = useRef(false);

  const ensureSameOriginAnalyser = useCallback((url?: string) => {
    if (typeof window === 'undefined' || !url || !audioRef.current) return;
    if (sourceConnectedRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }
    const isSameOrigin =
      url.startsWith('/') ||
      url.startsWith('blob:') ||
      url.startsWith('data:') ||
      url.startsWith(window.location.origin);
    if (!isSameOrigin) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
      sourceConnectedRef.current = true;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Fallback cleanly to algorithmic visualizer if Web Audio attachment is restricted
    }
  }, []);

  const getFrequencyData = useCallback((target: Uint8Array<ArrayBuffer>): boolean => {
    if (!analyserRef.current || !isPlaying) return false;
    try {
      analyserRef.current.getByteFrequencyData(target);
      return true;
    } catch {
      return false;
    }
  }, [isPlaying]);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);

    (async () => {
      const hasBackend = await isBackendAvailable();
      if (hasBackend) {
        try {
          const params = new URLSearchParams();
          params.set('source', sourceMode);
          if (submittedQuery) params.set('q', submittedQuery);
          const res = await fetch(`/api/music/catalog?${params.toString()}`);
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.includes('application/json')) {
            const data = (await res.json()) as { ok?: boolean; items?: MusicCatalogItem[] };
            if (active && data?.ok && Array.isArray(data.items) && data.items.length > 0) {
              setCatalog(data.items);
              return;
            }
          }
        } catch {
          // fall back cleanly to client catalog
        }
      }

      const clientItems = await fetchMusicCatalogClient(sourceMode, submittedQuery);
      if (active) {
        setCatalog(
          clientItems.map((m) => ({
            ...m,
            coverUrl: unwrapStaticImageUrl(m.coverUrl),
          })),
        );
      }
    })().finally(() => {
      if (active) setLoadingCatalog(false);
    });

    return () => {
      active = false;
    };
  }, [sourceMode, submittedQuery]);

  const currentTrack = activeRelease?.tracks[trackIndex] || null;

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      ensureSameOriginAnalyser(currentTrack.audioUrl);
      void audio.play().catch(() => {
        // gesture protection handled cleanly
      });
    }
  }, [currentTrack?.audioUrl, isPlaying, ensureSameOriginAnalyser]);

  const playRelease = useCallback(async (album: MusicCatalogItem) => {
    setLoadingRelease(true);
    setMusicError(null);
    setIsBuffering(true);

    try {
      const hasBackend = await isBackendAvailable();
      if (hasBackend && !album.id.startsWith('it:')) {
        try {
          const res = await fetch(`/api/music/stream?id=${encodeURIComponent(album.id)}`);
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.includes('application/json')) {
            const data = (await res.json()) as ResolvedMusicRelease & {
              ok?: boolean;
              error?: string;
            };
            if (data?.ok && data.tracks?.length) {
              setActiveRelease({
                ...data,
                coverUrl: data.coverUrl || album.coverUrl,
              });
              setTrackIndex(0);
              setCurrentTime(0);
              setDuration(0);
              setIsPlaying(true);
              return;
            }
          }
        } catch {
          // fall back cleanly to client stream resolver
        }
      }

      const resolved = await resolveMusicStreamClient(album.id, {
        title: album.title,
        artist: album.artist,
        coverUrl: album.coverUrl,
      });
      if (!resolved || !resolved.tracks.length) {
        setMusicError('Unable to load playable stream for this release.');
        setIsBuffering(false);
        return;
      }

      setActiveRelease({
        ...resolved,
        coverUrl: resolved.coverUrl || album.coverUrl,
      });
      setTrackIndex(0);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(true);
    } catch {
      setMusicError('Unable to reach audio stream resolver.');
      setIsBuffering(false);
    } finally {
      setLoadingRelease(false);
    }
  }, []);

  const playDirectRelease = useCallback((release: ResolvedMusicRelease) => {
    setMusicError(null);
    setLoadingRelease(false);
    setIsBuffering(false);
    setActiveRelease(release);
    setTrackIndex(0);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  }, []);

  const stepTrack = useCallback(
    (delta: -1 | 1) => {
      if (!activeRelease || activeRelease.tracks.length === 0) return;
      const total = activeRelease.tracks.length;
      if (total === 1 && catalog.length > 1) {
        const curCatalogIdx = catalog.findIndex((c) => c.id === activeRelease.id);
        const nextIdx = shuffleMode
          ? Math.floor(Math.random() * catalog.length)
          : (Math.max(0, curCatalogIdx) + delta + catalog.length) % catalog.length;
        const nextItem = catalog[nextIdx];
        if (nextItem) void playRelease(nextItem);
        return;
      }

      if (shuffleMode && total > 1) {
        let nextIdx = trackIndex;
        while (nextIdx === trackIndex) {
          nextIdx = Math.floor(Math.random() * total);
        }
        setTrackIndex(nextIdx);
      } else {
        setTrackIndex((prev) => (prev + delta + total) % total);
      }
      setCurrentTime(0);
      setIsPlaying(true);
    },
    [activeRelease, catalog, playRelease, shuffleMode, trackIndex],
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      void audio.play();
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const selectTrackIndex = useCallback((idx: number) => {
    setTrackIndex(idx);
    setCurrentTime(0);
    setIsPlaying(true);
  }, []);

  const seekTo = useCallback((seconds: number) => {
    setCurrentTime(seconds);
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
    }
  }, []);

  const closePlayer = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setActiveRelease(null);
  }, []);

  const playRandomPick = useCallback(() => {
    if (catalog.length === 0) return;
    const pick = catalog[Math.floor(Math.random() * catalog.length)];
    if (pick) void playRelease(pick);
  }, [catalog, playRelease]);

  return (
    <MusicPlayerContext.Provider
      value={{
        sourceMode,
        setSourceMode,
        submittedQuery,
        setSubmittedQuery,
        catalog,
        loadingCatalog,
        activeRelease,
        currentTrack,
        trackIndex,
        setTrackIndex,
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
        getFrequencyData,
      }}
    >
      <audio
        ref={audioRef}
        src={currentTrack?.audioUrl || undefined}
        preload="auto"
        onLoadStart={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
        }}
        onEnded={() => {
          if (repeatMode && audioRef.current) {
            audioRef.current.currentTime = 0;
            void audioRef.current.play();
          } else {
            stepTrack(1);
          }
        }}
      />
      {children}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer must be used within MusicPlayerProvider');
  }
  return ctx;
}
