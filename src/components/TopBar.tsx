import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  Maximize2,
  Menu,
  Moon,
  Music2,
  PanelLeft,
  Pause,
  Play,
  RotateCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sun,
} from 'lucide-react';
import { useMusicPlayer } from '../utils/musicContext';
import type { PortalTab } from '../utils/portalLogic';
import type { ResolvedThemeMode, VisualizerMode } from '../utils/themes';
import { AudioVisualizer } from './AudioVisualizer';
import type { BrowserTabItem } from './ProxyBrowserView';

interface TopBarProps {
  activeTab: PortalTab;
  browserTabs: BrowserTabItem[];
  activeBrowserTabId: string;
  settingsEnabled: boolean;
  aboutBlankEnabled: boolean;
  resolvedThemeMode: ResolvedThemeMode;
  visualizerMode?: VisualizerMode;
  visualizerSensitivity?: number;
  onToggleThemeMode: () => void;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onSelectTab: (tab: PortalTab) => void;
  onSelectBrowserTab: (tabId: string) => void;
  onSubmitOmnibox: (rawInput: string) => void;
  onOpenCloak: () => void;
  onOpenPromo?: () => void;
}

export function TopBar({
  activeTab,
  browserTabs,
  activeBrowserTabId,
  settingsEnabled,
  aboutBlankEnabled,
  resolvedThemeMode,
  visualizerMode = 'spectrum',
  visualizerSensitivity = 1.2,
  onToggleThemeMode,
  onToggleSidebar,
  onOpenMobileMenu,
  onSelectTab,
  onSelectBrowserTab,
  onSubmitOmnibox,
  onOpenCloak,
  onOpenPromo,
}: TopBarProps) {
  const {
    activeRelease,
    currentTrack,
    isPlaying,
    togglePlayPause,
    stepTrack,
  } = useMusicPlayer();

  const activeBrowserTab = browserTabs.find((t) => t.id === activeBrowserTabId);
  const computedDisplayUrl =
    activeTab === 'browser' && activeBrowserTab
      ? activeBrowserTab.targetUrl
      : activeTab === 'home'
        ? ''
        : `lux://${activeTab}`;

  const [omniboxValue, setOmniboxValue] = useState(computedDisplayUrl);
  const [omniboxFocused, setOmniboxFocused] = useState(false);

  useEffect(() => {
    if (!omniboxFocused) {
      setOmniboxValue(computedDisplayUrl);
    }
  }, [computedDisplayUrl, omniboxFocused]);

  const handleOmniboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = omniboxValue.trim();
    if (!clean) return;
    setOmniboxFocused(false);
    onSubmitOmnibox(clean);
  };

  return (
    <header className="sticky top-0 z-20 lux-header-glass border-b border-[var(--lux-border)]/70 backdrop-blur-xl select-none">
      <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 h-12">
        {/* Left Navigation Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={onOpenMobileMenu}
            className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
            onClick={onToggleSidebar}
            className="hidden md:flex w-7 h-7 rounded-lg items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Return Home"
            title="Home"
            onClick={() => onSelectTab('home')}
            className="hidden sm:flex w-7 h-7 rounded-lg items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            aria-label="Forward"
            title="Forward"
            onClick={() => {
              if (browserTabs.length > 0 && activeBrowserTabId) {
                onSelectBrowserTab(activeBrowserTabId);
              }
            }}
            className="hidden sm:flex w-7 h-7 rounded-lg items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            aria-label="Reload view"
            title="Reload"
            onClick={() => onSelectTab(activeTab)}
            className="hidden sm:flex w-7 h-7 rounded-lg items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          {aboutBlankEnabled && (
            <button
              type="button"
              aria-label="Open about:blank cloak"
              title="about:blank Cloak"
              onClick={onOpenCloak}
              className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Centered Frosted Glass Omnibox */}
        <form
          onSubmit={handleOmniboxSubmit}
          className="lux-search-glow flex-1 max-w-[540px] min-w-0 h-8 rounded-xl px-3 flex items-center gap-2"
        >
          <Search className="w-3.5 h-3.5 text-[var(--lux-muted)] shrink-0" />
          <label htmlFor="lux-omnibox-input" className="sr-only">
            Browser OS Address Bar
          </label>
          <input
            id="lux-omnibox-input"
            type="text"
            value={omniboxValue}
            onFocus={(e) => {
              setOmniboxFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => setOmniboxFocused(false)}
            onChange={(e) => setOmniboxValue(e.target.value)}
            placeholder="Search or enter website name"
            className="w-full bg-transparent text-xs text-[var(--lux-text)] placeholder:text-[var(--lux-muted)] focus:outline-none truncate"
          />
        </form>

        {/* Right Controls: Live Visualizer Mini-Player, Dark/Light Switcher & Quick Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2 rounded-xl bg-[var(--lux-input-bg)] border border-[var(--lux-border)] px-2.5 h-8 max-w-[270px] backdrop-blur-xl shadow-[inset_0_1px_0_var(--lux-glass-highlight)]">
            <button
              type="button"
              onClick={() => onSelectTab('music')}
              className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer group"
              title={
                currentTrack
                  ? `${currentTrack.title} — Open Music Studio`
                  : 'Open Music Studio'
              }
            >
              <Music2
                className={`w-3 h-3 shrink-0 ${
                  isPlaying
                    ? 'lux-accent-text'
                    : 'text-[var(--lux-muted)] group-hover:text-[var(--lux-text)]'
                }`}
              />
              <span className="text-[11px] text-[var(--lux-muted)] group-hover:text-[var(--lux-text)] truncate max-w-[115px]">
                {currentTrack
                  ? `${currentTrack.title}${activeRelease?.artist ? ` · ${activeRelease.artist}` : ''}`
                  : 'Music'}
              </span>
            </button>

            <div className="hidden lg:block w-11 shrink-0">
              <AudioVisualizer
                compact
                mode={visualizerMode}
                sensitivity={visualizerSensitivity}
                height={18}
              />
            </div>

            <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--lux-border)] shrink-0">
              <button
                type="button"
                aria-label="Previous track"
                onClick={() => {
                  if (currentTrack) stepTrack(-1);
                  else onSelectTab('music');
                }}
                className="w-5 h-5 rounded flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] cursor-pointer"
              >
                <SkipBack className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Pause music' : 'Play music'}
                onClick={() => {
                  if (currentTrack) togglePlayPause();
                  else onSelectTab('music');
                }}
                className="w-5 h-5 rounded flex items-center justify-center text-[var(--lux-text)] hover:text-[var(--lux-accent)] cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-2.5 h-2.5 fill-current" />
                ) : (
                  <Play className="w-2.5 h-2.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                aria-label="Next track"
                onClick={() => {
                  if (currentTrack) stepTrack(1);
                  else onSelectTab('music');
                }}
                className="w-5 h-5 rounded flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] cursor-pointer"
              >
                <SkipForward className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>

          {onOpenPromo && (
            <button
              type="button"
              aria-label="Watch 60fps Promo Reel"
              title="60 FPS Promo Reel"
              onClick={onOpenPromo}
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-[var(--lux-border)] bg-[var(--lux-input-bg)] hover:border-[var(--lux-border-strong)] hover:bg-[var(--lux-accent-soft)] text-[11px] font-semibold text-[var(--lux-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Film className="w-3.5 h-3.5 lux-accent-text shrink-0" />
              <span>60fps Promo</span>
            </button>
          )}

          <button
            type="button"
            aria-label={
              resolvedThemeMode === 'dark'
                ? 'Switch to Light Frosted mode'
                : 'Switch to Obsidian Dark mode'
            }
            title={
              resolvedThemeMode === 'dark'
                ? 'Switch to Light Mode'
                : 'Switch to Dark Mode'
            }
            onClick={onToggleThemeMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            {resolvedThemeMode === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          {settingsEnabled && (
            <button
              type="button"
              aria-label="Settings"
              title="Settings"
              onClick={() => onSelectTab('settings')}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[var(--lux-accent-soft)] text-[var(--lux-text)] border border-[var(--lux-border-strong)]'
                  : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
