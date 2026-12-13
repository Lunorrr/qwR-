import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface PromoVideoModalProps {
  open: boolean;
  onClose: () => void;
}

const PROMO_CHAPTERS = [
  { id: 'intro', label: '01 · Cat & Theme Flip', timeSec: 0 },
  { id: 'zoom', label: '02 · Cursor Lock Slow-Mo', timeSec: 6.4 },
  { id: 'boom', label: '03 · BOOM 2:30 Drop', timeSec: 10.2 },
  { id: 'showcase', label: '04 · Arcade & 3D Music', timeSec: 15.6 },
  { id: 'finale', label: '05 · Portal Finale', timeSec: 20.4 },
] as const;

export function PromoVideoModal({ open, onClose }: PromoVideoModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(24);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoadError(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const jumpToTime = (sec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = sec;
    setCurrentTime(sec);
    void vid.play().catch(() => {});
  };

  const togglePlayback = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lux-promo-modal-title"
          onClick={onClose}
          className="fixed inset-0 z-[70] bg-black/88 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[980px] rounded-3xl border border-white/[0.16] bg-[#08070f] text-white shadow-[0_40px_130px_rgba(0,0,0,0.98),0_0_80px_-24px_rgba(168,85,247,0.45)] overflow-hidden my-auto"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-white/[0.1] flex items-center justify-between gap-3 bg-gradient-to-r from-[#140e24] via-[#0b0914] to-[#08070f]">
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2 text-[10.5px] font-mono-tabular uppercase tracking-[0.16em] text-purple-300 font-semibold">
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span>Lux Unblocker · 60 FPS Motion Showreel</span>
                </div>
                <h2
                  id="lux-promo-modal-title"
                  className="text-base sm:text-lg font-bold tracking-tight text-white truncate"
                >
                  Bot Walkthrough &amp; 2:30 Bass-Boosted Drop Edit
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/assets/lux_promo_60fps.mp4"
                  download="Lux_Unblocker_60fps_Promo.mp4"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download 60fps MP4</span>
                </a>
                <button
                  type="button"
                  aria-label="Close promo reel"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 16:9 Video Stage */}
            <div className="relative aspect-video w-full bg-black">
              {loadError ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Film className="w-8 h-8 text-purple-400" />
                  <p className="text-sm font-semibold text-white">
                    Promo video file is currently initializing.
                  </p>
                  <p className="text-xs text-[#b5b2cc] max-w-md">
                    Once rendering completes, /assets/lux_promo_60fps.mp4 plays here at full 60 fps with synchronized audio.
                  </p>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  src="/assets/lux_promo_60fps.mp4"
                  controls
                  playsInline
                  preload="metadata"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    if (Number.isFinite(e.currentTarget.duration)) {
                      setDuration(e.currentTarget.duration);
                    }
                  }}
                  onError={() => setLoadError(true)}
                  className="w-full h-full object-contain bg-black block"
                />
              )}
            </div>

            {/* Chapter Scrubber & Transport */}
            <div className="px-5 py-3.5 bg-[#0b0914] border-t border-white/[0.08] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PROMO_CHAPTERS.map((chap, idx) => {
                    const nextStart = PROMO_CHAPTERS[idx + 1]?.timeSec ?? duration + 1;
                    const active = currentTime >= chap.timeSec && currentTime < nextStart;
                    return (
                      <button
                        key={chap.id}
                        type="button"
                        onClick={() => jumpToTime(chap.timeSec)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-mono-tabular font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-purple-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.65)]'
                            : 'bg-white/[0.06] text-[#c8c4dc] hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        {chap.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                    onClick={toggleMute}
                    className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Restart promo video"
                    onClick={() => jumpToTime(0)}
                    className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
