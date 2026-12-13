import { Megaphone, Pin, X } from 'lucide-react';
import type { AnnouncementTone } from '../utils/adminAuth';

interface AnnouncementBannerProps {
  text: string;
  tone: AnnouncementTone;
  pinned?: boolean;
  dismissible: boolean;
  onDismiss: () => void;
}

const TONE_STYLES: Record<AnnouncementTone, string> = {
  neutral: 'bg-[var(--lux-glass-bg-strong)] border-[var(--lux-border)] text-[var(--lux-text)]',
  silver: 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)]',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-900 dark:text-amber-100',
  alert: 'bg-red-500/15 border-red-500/35 text-red-900 dark:text-red-100',
};

export function AnnouncementBanner({
  text,
  tone,
  pinned = false,
  dismissible,
  onDismiss,
}: AnnouncementBannerProps) {
  if (!text.trim()) return null;

  return (
    <div
      role="status"
      aria-label="Site Announcement"
      className={`w-full border-b px-5 py-2.5 text-xs ${TONE_STYLES[tone]}`}
    >
      <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {pinned ? (
            <Pin className="w-3.5 h-3.5 shrink-0 lux-accent-text" />
          ) : (
            <Megaphone className="w-3.5 h-3.5 shrink-0 opacity-80" />
          )}
          <p className="leading-snug break-words">{text}</p>
        </div>

        {dismissible && !pinned && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss announcement"
            className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
