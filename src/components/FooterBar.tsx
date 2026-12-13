import type { EndpointHealthState } from '../utils/proxyEngine';
import { formatHealthStateLabel } from '../utils/proxyEngine';

interface FooterBarProps {
  healthState: EndpointHealthState;
  modeLabel: string;
  aboutBlankEnabled: boolean;
  settingsEnabled: boolean;
  ambientActive?: boolean;
  supabaseOnlineCount?: number;
  supabaseConnected?: boolean;
  onOpenSettings: () => void;
  onOpenTools: () => void;
  onOpenCloak: () => void;
  onOpenBookmarks: () => void;
  onOpenCommandPalette: () => void;
  onTriggerPanic: () => void;
}

export function FooterBar({
  healthState,
  modeLabel,
  aboutBlankEnabled,
  settingsEnabled,
  ambientActive = false,
  supabaseOnlineCount = 0,
  supabaseConnected = false,
  onOpenSettings,
  onOpenTools,
  onOpenCloak,
  onOpenBookmarks,
  onOpenCommandPalette,
  onTriggerPanic,
}: FooterBarProps) {
  const statusLabel = formatHealthStateLabel(healthState);
  const dotColor =
    healthState === 'connected' || healthState === 'fast' || healthState === 'ready'
      ? 'bg-[var(--lux-accent)]'
      : healthState === 'slow'
        ? 'bg-amber-400'
        : 'bg-[var(--lux-muted)]';

  return (
    <footer className="relative z-20 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-9 border-t border-[var(--lux-border)] bg-[var(--lux-glass-bg)] backdrop-blur-md text-[11px] sm:text-[11.5px] text-[var(--lux-muted)]">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {settingsEnabled ? (
          <button
            type="button"
            onClick={onOpenSettings}
            title={modeLabel}
            className="inline-flex items-center gap-1.5 sm:gap-2 hover:text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded truncate"
          >
            <span aria-hidden="true" className={`w-1.5 h-1.5 shrink-0 rounded-full ${dotColor}`} />
            <span>Gateway: {statusLabel}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap truncate">
            <span aria-hidden="true" className={`w-1.5 h-1.5 shrink-0 rounded-full ${dotColor}`} />
            <span>Gateway: {statusLabel}</span>
          </span>
        )}

        {supabaseConnected && (
          <span className="hidden md:inline-flex items-center gap-1.5 font-mono-tabular text-[10.5px] text-[var(--lux-accent)]">
            <span aria-hidden="true">·</span>
            <span>Realtime: {Math.max(1, supabaseOnlineCount)} online</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-block hover:text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded font-mono-tabular"
        >
          Ctrl+K
        </button>

        <button
          type="button"
          onClick={onOpenTools}
          className={`transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded ${
            ambientActive
              ? 'lux-accent-text font-medium'
              : 'hover:text-[var(--lux-text)]'
          }`}
        >
          {ambientActive ? 'Tools · Audio On' : 'Tools'}
        </button>

        <button
          type="button"
          onClick={onTriggerPanic}
          title="Instant Panic Cloak (Shift+Esc)"
          className="hover:text-amber-500 dark:hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded"
        >
          Panic<span className="hidden sm:inline"> (Shift+Esc)</span>
        </button>

        {aboutBlankEnabled && (
          <button
            type="button"
            onClick={onOpenCloak}
            className="hidden sm:inline-block hover:text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded"
          >
            about:blank
          </button>
        )}

        <button
          type="button"
          onClick={onOpenBookmarks}
          className="hover:text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lux-accent)] rounded"
        >
          Bookmarks
        </button>
      </div>
    </footer>
  );
}
