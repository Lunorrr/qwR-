import React, { useRef } from 'react';
import {
  Bot,
  ChevronsLeft,
  ChevronsRight,
  Clapperboard,
  Disc3,
  Film,
  Gamepad2,
  Globe,
  Home,
  LayoutGrid,
  Link2,
  MessageSquare,
  Monitor,
  Plus,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { PortalTab, QuickTile } from '../utils/portalLogic';
import { LuxCatLogo } from './LuxCatLogo';
import type { BrowserTabItem } from './ProxyBrowserView';

interface SidebarRailProps {
  activeTab: PortalTab;
  collapsed: boolean;
  mobileOpen: boolean;
  tiles: QuickTile[];
  browserTabs: BrowserTabItem[];
  activeBrowserTabId: string;
  appsEnabled: boolean;
  gamesEnabled: boolean;
  chatEnabled: boolean;
  settingsEnabled: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectTab: (tab: PortalTab) => void;
  onSelectBrowserTab: (tabId: string) => void;
  onCloseBrowserTab: (tabId: string) => void;
  onAddNewBrowserTab: () => void;
  onLaunchTile: (tile: QuickTile) => void;
  onRemoveTile: (tileId: string) => void;
  onOpenNewTileModal: () => void;
  onOpenTools: () => void;
  onOpenPromo?: () => void;
  onTriggerHiddenAdmin: () => void;
}

const PINNED_QUICK_LAUNCH: Array<{
  id: string;
  label: string;
  url: string;
  renderIcon: () => React.ReactNode;
}> = [
  {
    id: 'pin-youtube',
    label: 'YouTube',
    url: 'https://www.youtube.com',
    renderIcon: () => (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4.5" fill="#FF0033" />
        <path d="M10 9.2v5.6l5-2.8-5-2.8z" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'pin-discord',
    label: 'Discord',
    url: 'https://discord.com/app',
    renderIcon: () => (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">
        <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.03.02.06.03.09.02 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z" />
      </svg>
    ),
  },
  {
    id: 'pin-google',
    label: 'Google',
    url: 'https://www.google.com/?igu=1',
    renderIcon: () => (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.5z"
          fill="#4285F4"
        />
        <path
          d="M12 22c2.7 0 5-.9 6.7-2.4l-3.4-2.6c-.9.6-2.1 1-3.3 1-2.5 0-4.7-1.7-5.5-4H3v2.7C4.7 19.9 8.1 22 12 22z"
          fill="#34A853"
        />
        <path
          d="M6.5 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.3H3C2.4 8.7 2 10.3 2 12s.4 3.3 1 4.7L6.5 14z"
          fill="#FBBC05"
        />
        <path
          d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8C17 3.1 14.7 2 12 2 8.1 2 4.7 4.1 3 7.3L6.5 10c.8-2.3 3-4 5.5-4z"
          fill="#EA4335"
        />
      </svg>
    ),
  },
  {
    id: 'pin-spotify',
    label: 'Spotify',
    url: 'https://open.spotify.com',
    renderIcon: () => (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="#1ED760" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.58 14.42a.62.62 0 0 1-.86.2c-2.36-1.44-5.32-1.77-8.82-.97a.62.62 0 1 1-.27-1.22c3.82-.87 7.1-.5 9.74 1.12.3.18.39.57.21.87zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.7-1.66-6.82-2.14-10.01-1.17a.78.78 0 1 1-.45-1.5c3.64-1.1 8.18-.57 11.27 1.33.36.22.48.7.26 1.08zm.1-2.83C14.66 8.95 9.32 8.77 6.22 9.71a.94.94 0 1 1-.55-1.8c3.56-1.08 9.46-.87 13.19 1.34a.94.94 0 0 1-.96 1.62z" />
      </svg>
    ),
  },
  {
    id: 'pin-github',
    label: 'GitHub',
    url: 'https://github.com',
    renderIcon: () => (
      <svg width="19" height="19" viewBox="0 0 24 24" className="fill-[#18162b] dark:fill-[#F1F5F9]" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.73 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.26C22 6.58 17.52 2 12 2z" />
      </svg>
    ),
  },
];

const TAB_LABELS: Record<PortalTab, string> = {
  home: 'Home',
  apps: 'Apps',
  games: 'Games',
  movies: 'Movies',
  music: 'Music',
  ai: 'Lux AI',
  chat: 'Chat',
  winvm: 'VMs',
  linkgen: 'Linkgen',
  settings: 'Settings',
  browser: 'Browser',
  player: 'Arcade',
};

export function SidebarRail({
  activeTab,
  collapsed,
  mobileOpen,
  tiles,
  browserTabs,
  activeBrowserTabId,
  appsEnabled,
  gamesEnabled,
  chatEnabled,
  settingsEnabled,
  onToggleCollapse,
  onCloseMobile,
  onSelectTab,
  onSelectBrowserTab,
  onCloseBrowserTab,
  onAddNewBrowserTab,
  onLaunchTile,
  onRemoveTile,
  onOpenNewTileModal,
  onOpenTools,
  onOpenPromo,
  onTriggerHiddenAdmin,
}: SidebarRailProps) {
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleBrandSecretTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onTriggerHiddenAdmin();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2000);
    onSelectTab('home');
    onCloseMobile();
  };

  const navItems: Array<{
    id: PortalTab;
    label: string;
    icon: typeof Home;
    visible: boolean;
  }> = [
    { id: 'games', label: 'Games', icon: Gamepad2, visible: gamesEnabled },
    { id: 'music', label: 'Music', icon: Disc3, visible: true },
    { id: 'movies', label: 'Movies', icon: Clapperboard, visible: true },
    { id: 'ai', label: 'Lux AI', icon: Bot, visible: true },
    { id: 'chat', label: 'Chat', icon: MessageSquare, visible: chatEnabled },
    { id: 'winvm', label: 'VMs', icon: Monitor, visible: true },
    { id: 'linkgen', label: 'Linkgen', icon: Link2, visible: true },
    { id: 'apps', label: 'Apps', icon: LayoutGrid, visible: appsEnabled },
  ];

  const customTiles = tiles.filter((t) => t.kind === 'custom');

  const renderSidebarBody = (isCompact: boolean) => (
    <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden no-scrollbar py-3.5">
      {/* Desktop & Mobile Brand Lockup */}
      {!isCompact && (
        <div className="flex items-center justify-between px-3.5 pb-3">
          <button
            type="button"
            onClick={handleBrandSecretTap}
            className="text-left cursor-pointer focus:outline-none"
          >
            <LuxCatLogo variant="compact" />
          </button>
          {mobileOpen && (
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={onCloseMobile}
              className="md:hidden w-7 h-7 rounded-lg flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Arc-Style 2x3 Pinned Quick-Launch Grid */}
      {!isCompact && (
        <div className="px-3.5 pb-4">
          <div className="grid grid-cols-3 gap-2">
            {PINNED_QUICK_LAUNCH.map((pin) => (
              <button
                key={pin.id}
                type="button"
                title={pin.label}
                aria-label={`Launch ${pin.label}`}
                onClick={() => {
                  onLaunchTile({
                    id: pin.id,
                    label: pin.label,
                    url: pin.url,
                    kind: 'custom',
                  });
                  onCloseMobile();
                }}
                className="h-11 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-[var(--lux-border)] hover:border-[var(--lux-border-strong)] flex items-center justify-center transition-all cursor-pointer shadow-[inset_0_1px_0_var(--lux-glass-highlight)] backdrop-blur-md"
              >
                {pin.renderIcon()}
              </button>
            ))}

            <button
              type="button"
              title="Add shortcut"
              aria-label="Add shortcut"
              onClick={() => {
                onOpenNewTileModal();
                onCloseMobile();
              }}
              className="h-11 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] border border-dashed border-[var(--lux-border)] hover:border-[var(--lux-border-strong)] flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] transition-all cursor-pointer backdrop-blur-md"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {customTiles.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mt-2">
              {customTiles.slice(0, 3).map((tile) => (
                <div key={tile.id} className="relative group">
                  <button
                    type="button"
                    title={tile.label}
                    aria-label={`Launch ${tile.label}`}
                    onClick={() => {
                      onLaunchTile(tile);
                      onCloseMobile();
                    }}
                    className="w-full h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.055] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-[var(--lux-border)] flex items-center justify-center text-xs font-semibold text-[var(--lux-text)] cursor-pointer truncate px-1.5 backdrop-blur-md"
                  >
                    {tile.label.slice(0, 4)}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove shortcut ${tile.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveTile(tile.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--lux-surface)] border border-[var(--lux-border)] text-[var(--lux-muted)] hover:text-[var(--lux-text)] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TABS Section */}
      {!isCompact ? (
        <div className="px-3.5 pb-4">
          <div className="flex items-center justify-between px-1 mb-2">
            <span className="text-[10px] font-semibold tracking-[0.1em] text-[var(--lux-muted)] uppercase select-none">
              Tabs
            </span>
            <button
              type="button"
              onClick={() => {
                onAddNewBrowserTab();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>New Tab</span>
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <div className="flex flex-col gap-1">
            {/* Active Workspace Tab */}
            <div
              className={`group relative flex items-center justify-between rounded-xl px-2.5 h-9 transition-all ${
                activeTab !== 'browser'
                  ? 'bg-black/[0.06] dark:bg-white/[0.13] text-[var(--lux-text)] font-semibold border border-[var(--lux-border-strong)] shadow-[inset_0_1px_0_var(--lux-glass-highlight),0_10px_24px_-12px_var(--lux-glow)] backdrop-blur-md'
                  : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={handleBrandSecretTap}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left text-[13px] cursor-pointer"
              >
                <Home className={`w-3.5 h-3.5 shrink-0 ${activeTab !== 'browser' ? 'lux-accent-text' : 'opacity-80'}`} />
                <span className="truncate">
                  {activeTab !== 'browser' ? TAB_LABELS[activeTab] || 'Home' : 'Home'}
                </span>
              </button>
            </div>

            {/* Open Proxy Browser Tabs */}
            {browserTabs.map((tab) => {
              const isTabActive =
                activeTab === 'browser' && tab.id === activeBrowserTabId;
              return (
                <div
                  key={tab.id}
                  className={`group flex items-center justify-between gap-1.5 rounded-xl pl-2.5 pr-1.5 h-9 transition-all ${
                    isTabActive
                      ? 'bg-black/[0.06] dark:bg-white/[0.13] text-[var(--lux-text)] font-semibold border border-[var(--lux-border-strong)] shadow-[inset_0_1px_0_var(--lux-glass-highlight),0_10px_24px_-12px_var(--lux-glow)] backdrop-blur-md'
                      : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBrowserTab(tab.id);
                      onCloseMobile();
                    }}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left text-[13px] cursor-pointer"
                  >
                    <Globe className={`w-3.5 h-3.5 shrink-0 ${isTabActive ? 'lux-accent-text' : 'opacity-80'}`} />
                    <span className="truncate">{tab.title}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Close tab ${tab.title}`}
                    onClick={() => onCloseBrowserTab(tab.id)}
                    className={`w-5 h-5 rounded-md flex items-center justify-center transition-opacity cursor-pointer shrink-0 ${
                      isTabActive
                        ? 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)]'
                        : 'opacity-0 group-hover:opacity-100 text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)]'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 px-2 pb-3">
          <button
            type="button"
            title="Home"
            aria-label="Home"
            aria-current={activeTab === 'home' ? 'page' : undefined}
            onClick={handleBrandSecretTap}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'home'
                ? 'bg-black/[0.07] dark:bg-white/[0.15] text-[var(--lux-text)] border border-[var(--lux-border-strong)] shadow-md'
                : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)]'
            }`}
          >
            <Home className="w-[17px] h-[17px]" />
          </button>
          <button
            type="button"
            title="New Proxy Tab"
            aria-label="Open new browser tab"
            onClick={onAddNewBrowserTab}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-all cursor-pointer"
          >
            <Plus className="w-[17px] h-[17px]" />
          </button>
        </div>
      )}

      {/* Workspace Section Header & Collapse Control */}
      {!isCompact ? (
        <div className="px-3.5 pt-3 border-t border-[var(--lux-border)]">
          <div className="flex items-center justify-between px-1 mb-2 gap-2">
            <span className="text-[10px] font-semibold tracking-[0.1em] text-[var(--lux-muted)] uppercase select-none">
              Workspace
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="hidden md:inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Collapse</span>
              <ChevronsLeft className="w-3 h-3 shrink-0" />
            </button>
          </div>
        </div>
      ) : (
        <div className="hidden md:flex justify-center pt-2 pb-2 border-t border-[var(--lux-border)] mx-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-10 h-8 rounded-xl flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Workspace Navigation */}
      <nav
        aria-label="Workspace Navigation"
        className={`flex flex-col gap-1 flex-1 ${isCompact ? 'items-center px-2' : 'px-3.5'}`}
      >
        {navItems
          .filter((item) => item.visible)
          .map(({ id, label, icon: Icon }) => {
            const active =
              activeTab === id || (id === 'games' && activeTab === 'player');
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  onSelectTab(id);
                  onCloseMobile();
                }}
                className={
                  isCompact
                    ? `w-10 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'bg-black/[0.07] dark:bg-white/[0.13] text-[var(--lux-text)] border border-[var(--lux-border-strong)] shadow-[inset_0_1px_0_var(--lux-glass-highlight),0_0_18px_-6px_var(--lux-glow)]'
                          : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] border border-transparent'
                      }`
                    : `w-full h-9 rounded-xl px-2.5 flex items-center gap-2.5 text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-black/[0.06] dark:bg-white/[0.11] text-[var(--lux-text)] border border-[var(--lux-border-strong)] shadow-[inset_0_1px_0_var(--lux-glass-highlight)]'
                          : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
                      }`
                }
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'lux-accent-text' : 'opacity-85'}`} />
                {!isCompact && <span className="truncate">{label}</span>}
              </button>
            );
          })}

        {/* Utility Footer pinned cleanly at bottom */}
        <div
          className={`mt-auto pt-3 border-t border-[var(--lux-border)] flex flex-col gap-1 ${
            isCompact ? 'items-center w-full' : ''
          }`}
        >
          {onOpenPromo && (
            <button
              type="button"
              title="60fps Promo Reel"
              aria-label="Watch 60fps Promo Reel"
              onClick={() => {
                onOpenPromo();
                onCloseMobile();
              }}
              className={
                isCompact
                  ? 'w-10 h-9 rounded-xl flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-all cursor-pointer'
                  : 'w-full h-9 rounded-xl px-2.5 flex items-center gap-2.5 text-[13px] font-medium text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all cursor-pointer whitespace-nowrap'
              }
            >
              <Film className="w-4 h-4 shrink-0 lux-accent-text" />
              {!isCompact && <span className="truncate">Promo Reel</span>}
            </button>
          )}

          <button
            type="button"
            title="Audio & Cloak Tools"
            aria-label="Audio & Cloak Tools"
            onClick={() => {
              onOpenTools();
              onCloseMobile();
            }}
            className={
              isCompact
                ? 'w-10 h-9 rounded-xl flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] transition-all cursor-pointer'
                : 'w-full h-9 rounded-xl px-2.5 flex items-center gap-2.5 text-[13px] font-medium text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all cursor-pointer whitespace-nowrap'
            }
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 opacity-85" />
            {!isCompact && <span className="truncate">Tools</span>}
          </button>

          {settingsEnabled && (
            <button
              type="button"
              title="Settings"
              aria-label="Settings"
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              onClick={() => {
                onSelectTab('settings');
                onCloseMobile();
              }}
              className={
                isCompact
                  ? `w-10 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'bg-black/[0.07] dark:bg-white/[0.13] text-[var(--lux-text)] border border-[var(--lux-border-strong)]'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)] border border-transparent'
                    }`
                  : `w-full h-9 rounded-xl px-2.5 flex items-center gap-2.5 text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                      activeTab === 'settings'
                        ? 'bg-black/[0.06] dark:bg-white/[0.11] text-[var(--lux-text)] border border-[var(--lux-border-strong)] shadow-[inset_0_1px_0_var(--lux-glass-highlight)]'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
                    }`
              }
            >
              <Settings className={`w-4 h-4 shrink-0 ${activeTab === 'settings' ? 'lux-accent-text' : 'opacity-85'}`} />
              {!isCompact && <span className="truncate">Settings</span>}
            </button>
          )}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Frosted Translucent Sidebar */}
      <aside
        aria-label="Workspace Side Rail"
        className={`hidden md:flex flex-col shrink-0 lux-rail-glass z-30 select-none transition-[width] duration-200 ease-out overflow-hidden ${
          collapsed ? 'w-[64px]' : 'w-[236px]'
        }`}
      >
        {renderSidebarBody(collapsed)}
      </aside>

      {/* Mobile Slide-Over Frosted Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <aside
            aria-label="Mobile Workspace Drawer"
            className="relative z-10 w-[252px] max-w-[82vw] h-full lux-rail-glass select-none overflow-hidden"
          >
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}
    </>
  );
}
