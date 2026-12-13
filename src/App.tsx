import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AdminConsoleModal } from './components/AdminConsoleModal';
import { AiAssistantView } from './components/AiAssistantView';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import { AppsView } from './components/AppsView';
import { ChatroomView, type ChatUserIdentity } from './components/ChatroomView';
import { CommandPalette } from './components/CommandPalette';
import { FooterBar } from './components/FooterBar';
import { GamePlayerView } from './components/GamePlayerView';
import { GamesView } from './components/GamesView';
import { HomeView } from './components/HomeView';
import { InteractiveBackdrop } from './components/InteractiveBackdrop';
import { LinkgenView } from './components/LinkgenView';
import { LockdownScreen } from './components/LockdownScreen';
import { MoviesView } from './components/MoviesView';
import { MusicView } from './components/MusicView';
import { AddTileModal, PortalInfoModal } from './components/PortalModals';
import { PromoVideoModal } from './components/PromoVideoModal';
import { PixelCatCompanion } from './components/PixelCatCompanion';
import {
  ProxyBrowserView,
  type BrowserTabItem,
} from './components/ProxyBrowserView';
import { SettingsView } from './components/SettingsView';
import { SidebarRail } from './components/SidebarRail';
import { ToolsModal } from './components/ToolsModal';
import { TopBar } from './components/TopBar';
import {
  WELCOME_STORAGE_KEY,
  WelcomeGreetingModal,
} from './components/WelcomeGreetingModal';
import { WindowsVmView } from './components/WindowsVmView';
import { MusicPlayerProvider } from './utils/musicContext';
import {
  normalizeAdminSiteConfig,
  readServerAdminToken,
  readStoredAdminSiteConfig,
  saveStoredAdminSiteConfig,
  type AdminSiteConfig,
} from './utils/adminAuth';
import { validateChatPassword, validateChatUsername } from './utils/chatAuthHelpers';
import {
  detectSavedOrClonedEnvironment,
  isAllowedPortalHost,
  type CloneDetectionResult,
} from './utils/antiClone';
import { ambientAudio, type AmbientSoundscapeId } from './utils/ambientAudio';
import {
  addAdminOperatorInCloud,
  checkIsCloudAdmin,
  consumeGoogleRedirectResult,
  createProxyNodeInCloud,
  deleteChatMessageInCloud,
  deleteDmMessageInCloud,
  deleteProxyNodeInCloud,
  publishSiteConfigToCloud,
  purgeChatMessagesInCloud,
  removeAdminOperatorInCloud,
  removeUserRoleInCloud,
  sendChatMessageToCloud,
  sendDmMessageToCloud,
  setUserRoleInCloud,
  signInChatUser,
  signInWithGooglePopup,
  signInWithGoogleRedirectFallback,
  signOutFirebase,
  signUpChatUser,
  subscribeAdminOperators,
  subscribeChatMessages,
  subscribeDmMessages,
  subscribeDmThreads,
  subscribeFirebaseAuth,
  subscribeProxyNodes,
  subscribeSiteConfig,
  subscribeUserDirectory,
  subscribeUserRoles,
  subscribeUserSettings,
  toggleProxyNodeInCloud,
  upsertUserDirectoryEntry,
  type AdminOperatorItem,
  type ChatMessageItem,
  type ChatMessageRole,
  type CloudSyncStatus,
  type DirectoryUserItem,
  type DmMessageItem,
  type DmThreadItem,
  type UserRoleItem,
} from './utils/firebaseSync';
import {
  GN_ZONES_URL,
  fetchAndMergeCommunityCatalog,
  filterVisibleCatalogGames,
  getBuiltInGamesCatalog,
  getPinnedCatalogGames,
  type CatalogGame,
} from './utils/gamesCatalog';
import { decodeMintedLinkToken } from './utils/linkGenerator';
import {
  APPS_CATALOG,
  DEFAULT_SETTINGS,
  DEFAULT_TILES,
  TAB_CLOAK_META,
  TAB_CLOAK_TITLES,
  type AppItem,
  type PortalSettings,
  type PortalTab,
  type QuickTile,
  type TabCloakPreset,
} from './utils/portalLogic';
import {
  SEARCH_ENGINE_TEMPLATES,
  buildTargetUrl,
  initializeProxyTransport,
  isStaticGithubPagesHost,
  launchInAboutBlank,
  type CloudProxyNode,
  type TransportStatus,
} from './utils/proxyEngine';
import { isBackendAvailable, resolveSafePortalHref } from './utils/runtimeEnv';
import {
  clearStoredServerChatSession,
  deleteServerChatMessage,
  deleteServerDmMessage,
  fetchServerChatState,
  fetchServerDmMessages,
  mergeChatMessages,
  mergeDirectoryUsers,
  readStoredServerChatSession,
  sendServerChatMessage,
  sendServerDmMessage,
  signInServerChatUser,
  signUpServerChatUser,
  updateServerChatHandle,
  verifyServerChatSession,
  type ServerChatUser,
} from './utils/serverChatSync';
import {
  broadcastSupabaseChatMessage,
  broadcastSupabaseSettingsSync,
  broadcastSupabaseSiteConfig,
  getOrCreateSupabaseClientId,
  readStoredSupabaseConfig,
  subscribeSupabaseRealtime,
  type SupabaseConfig,
  type SupabaseSyncStatus,
} from './utils/supabaseSync';
import {
  applyThemeToDocument,
  getPresetThemeSettings,
  normalizeThemeSettings,
  readStoredThemeSettings,
  resolveEffectiveThemeMode,
  saveStoredThemeSettings,
  type ThemePresetId,
  type ThemeSettings,
} from './utils/themes';

const STORAGE_KEYS = {
  settings: 'lux_unblocker_settings_v1',
  tiles: 'lux_unblocker_tiles_v1',
  bookmarks: 'lux_unblocker_bookmarks_v1',
  recentGames: 'lux_unblocker_recent_games_v1',
};

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function readStoredArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  return (
    <MusicPlayerProvider>
      <LuxPortalShell />
    </MusicPlayerProvider>
  );
}

function LuxPortalShell() {
  const [activeTab, setActiveTab] = useState<PortalTab>('home');
  const [settings, setSettings] = useState<PortalSettings>(() =>
    readStored(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  );
  const [theme, setTheme] = useState<ThemeSettings>(() => readStoredThemeSettings());
  const [tiles, setTiles] = useState<QuickTile[]>(() =>
    readStoredArray(STORAGE_KEYS.tiles, DEFAULT_TILES),
  );
  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() =>
    readStoredArray(STORAGE_KEYS.bookmarks, []),
  );
  const [recentGameIds, setRecentGameIds] = useState<string[]>(() =>
    readStoredArray(STORAGE_KEYS.recentGames, []),
  );
  const [gamesCatalog, setGamesCatalog] = useState<CatalogGame[]>(() =>
    getBuiltInGamesCatalog(),
  );
  const [adminConfig, setAdminConfig] = useState<AdminSiteConfig>(() =>
    readStoredAdminSiteConfig(),
  );
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [toolsModalOpen, setToolsModalOpen] = useState(false);
  const [soundscape, setSoundscape] = useState<AmbientSoundscapeId>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.35);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Firebase Live Sync State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>({
    configured: false,
    connected: false,
    lastError: null,
  });
  const [cloudNodes, setCloudNodes] = useState<CloudProxyNode[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUserItem[]>([]);
  const [dmThreads, setDmThreads] = useState<DmThreadItem[]>([]);
  const [activeDmThreadId, setActiveDmThreadId] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<DmMessageItem[]>([]);
  const [userRoles, setUserRoles] = useState<Record<string, UserRoleItem>>({});
  const [adminOperators, setAdminOperators] = useState<AdminOperatorItem[]>([]);

  // Supabase Realtime Sync State
  const supabaseClientId = useMemo(() => getOrCreateSupabaseClientId(), []);
  const [supabaseConfig] = useState<SupabaseConfig>(() =>
    readStoredSupabaseConfig(),
  );
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseSyncStatus>({
    configured: false,
    connected: false,
    channelState: 'idle',
    onlineCount: 0,
    peers: [],
    lastSyncedAt: null,
    lastError: null,
  });
  const [supabaseMessages, setSupabaseMessages] = useState<ChatMessageItem[]>([]);
  const supabaseUpdaterRef = useRef<((handle: string, activeTab: string) => void) | null>(
    null,
  );
  const suppressSupabaseBroadcastRef = useRef(false);
  const suppressCloudSyncRef = useRef(false);

  // Built-in Express Server Chat & Auth Sync (works immediately with zero Firebase setup)
  const [serverChatSession, setServerChatSession] = useState<{
    token: string;
    user: ServerChatUser;
  } | null>(() => readStoredServerChatSession());
  const [serverChatConnected, setServerChatConnected] = useState(false);
  const [serverChatMessages, setServerChatMessages] = useState<ChatMessageItem[]>([]);
  const [serverDirectoryUsers, setServerDirectoryUsers] = useState<DirectoryUserItem[]>([]);
  const [serverDmThreads, setServerDmThreads] = useState<DmThreadItem[]>([]);
  const [serverDmMessages, setServerDmMessages] = useState<DmMessageItem[]>([]);

  const [probing, setProbing] = useState(false);
  const [transportStatus, setTransportStatus] = useState<TransportStatus>(() => ({
    swRegistered: false,
    swControlling: false,
    transportReachable: false,
    builtinRelayOnline: !isStaticGithubPagesHost(),
    cloudPoolActive: false,
    isStaticHost: isStaticGithubPagesHost(),
    healthState: 'testing',
    modeLabel: 'Testing...',
    endpoints: [],
  }));

  const [browserTabs, setBrowserTabs] = useState<BrowserTabItem[]>([]);
  const [activeBrowserTabId, setActiveBrowserTabId] = useState<string>('');
  const [activeGame, setActiveGame] = useState<CatalogGame | null>(null);

  const [addTileOpen, setAddTileOpen] = useState(false);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{
    mode: 'cloak' | 'bookmarks';
    title: string;
  } | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' || params.get('intro') === '0') {
          return false;
        }
      }
      return localStorage.getItem(WELCOME_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [sealCheckDone, setSealCheckDone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return isAllowedPortalHost(window.location.hostname, window.location.protocol);
  });
  const [runtimeSealVerified, setRuntimeSealVerified] = useState<boolean>(false);
  const [cloneBlock, setCloneBlock] = useState<CloneDetectionResult>(() => {
    if (typeof window === 'undefined') {
      return { blocked: false, reason: null, message: '' };
    }
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const hasScraperAttrs = Boolean(
      docEl &&
        (docEl.hasAttribute('data-single-file') ||
          Boolean(document.querySelector('[data-single-file], meta[name*="save-page-we" i]'))),
    );
    const sampleHtml = docEl ? docEl.innerHTML.slice(0, 1200) : '';
    const allowedNow = isAllowedPortalHost(window.location.hostname, window.location.protocol);
    return detectSavedOrClonedEnvironment({
      protocol: window.location.protocol,
      hostname: window.location.hostname,
      href: window.location.href,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      htmlContent: sampleHtml,
      hasScraperAttrs,
      protectSource: true,
      runtimeSealVerified: allowedNow,
    });
  });

  // Apply custom theme CSS variables immediately and persist
  useEffect(() => {
    applyThemeToDocument(theme);
    saveStoredThemeSettings(theme);
    if (theme.mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handleMediaChange = () => applyThemeToDocument(theme);
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, [theme]);

  // Handle cloaked minted link query parameters (?d=, ?go=, ?cloak=, ?tab=)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const safeHref = resolveSafePortalHref('');
      const searchStr =
        window.location.search ||
        (safeHref ? new URL(safeHref).search : '');
      if (!searchStr || searchStr === '?') return;

      const params = new URLSearchParams(searchStr);
      const tokenParam = params.get('d');
      const goParam = params.get('go');
      const cloakParam = params.get('cloak');
      const tabParam = params.get('tab');

      const decodedToken = tokenParam ? decodeMintedLinkToken(tokenParam) : null;
      const requestedCloak = decodedToken?.c || cloakParam;
      if (requestedCloak && requestedCloak in TAB_CLOAK_META) {
        setSettings((prev) => ({
          ...prev,
          tabCloak: requestedCloak as TabCloakPreset,
        }));
      }

      if (decodedToken?.t) {
        const label = decodedToken.l || decodedToken.t;
        const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setBrowserTabs((prev) => [
          ...prev,
          { id, title: label, targetUrl: decodedToken.t!, history: [decodedToken.t!], historyIndex: 0 },
        ]);
        setActiveBrowserTabId(id);
        setActiveTab('browser');
      } else if (goParam) {
        const resolved = buildTargetUrl(goParam, settings.searchEngine);
        if (resolved) {
          const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          setBrowserTabs((prev) => [
            ...prev,
            {
              id,
              title: resolved.displayTitle,
              targetUrl: resolved.targetUrl,
              history: [resolved.targetUrl],
              historyIndex: 0,
            },
          ]);
          setActiveBrowserTabId(id);
          setActiveTab('browser');
        }
      } else if (
        tabParam &&
        ['home', 'apps', 'games', 'movies', 'music', 'ai', 'chat', 'winvm', 'linkgen', 'settings'].includes(
          tabParam,
        )
      ) {
        setActiveTab(tabParam as PortalTab);
      }

      if (
        (tokenParam || goParam) &&
        window.location.origin !== 'null' &&
        /^https?:$/i.test(window.location.protocol)
      ) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('d');
        cleanUrl.searchParams.delete('go');
        cleanUrl.searchParams.delete('id');
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    } catch {
      // ignore malformed URL params
    }
  }, []);

  // Silent background refresh of catalog & updated ports (never exposed in Settings UI)
  useEffect(() => {
    let active = true;
    fetchAndMergeCommunityCatalog(getBuiltInGamesCatalog(), GN_ZONES_URL).then((merged) => {
      if (active && merged.length > gamesCatalog.length) {
        setGamesCatalog(merged);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase Auth, Google redirect sign-in result, & Cloud Admin privilege
  useEffect(() => {
    void consumeGoogleRedirectResult();
    return subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsCloudAdmin(false);
        return;
      }
      void checkIsCloudAdmin(user).then(setIsCloudAdmin);
    });
  }, []);

  // Subscribe to Firebase per-user synced settings (/userSettings/{uid})
  useEffect(() => {
    if (!firebaseUser) return;
    return subscribeUserSettings(firebaseUser.uid, (cloud) => {
      if (!cloud) return;
      suppressCloudSyncRef.current = true;
      setTheme((prev) =>
        normalizeThemeSettings({
          ...prev,
          presetId: cloud.themePreset,
          mode: cloud.themeMode,
          bgColor: cloud.bgColor,
          surfaceColor: cloud.surfaceColor,
          accentColor: cloud.accentColor,
          glassIntensity: cloud.glassIntensity,
          smoothTransitions: cloud.smoothTransitions,
          visualizerMode: cloud.visualizerMode,
          visualizerSensitivity: cloud.visualizerSensitivity,
        }),
      );
      setSettings((prev) => ({
        ...prev,
        proxyEngine: cloud.proxyEngine,
        corsRelayUrl: cloud.corsRelayUrl || prev.corsRelayUrl,
        wispUrl: cloud.wispUrl || prev.wispUrl,
        customProxyUrl: cloud.customProxyUrl,
        searchEngine: cloud.searchEngine,
        tabCloak: cloud.tabCloak,
      }));
      window.setTimeout(() => {
        suppressCloudSyncRef.current = false;
      }, 60);
    });
  }, [firebaseUser]);

  // Load Express Server global config, roles fallback, & runtime anti-clone seal
  useEffect(() => {
    if (isStaticGithubPagesHost()) {
      setSealCheckDone(true);
      return;
    }
    let active = true;
    fetch('/api/site-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok) {
          if (
            data.runtimeSeal &&
            typeof data.runtimeSeal.sig === 'string' &&
            /^[a-f0-9]{64}$/i.test(data.runtimeSeal.sig)
          ) {
            setRuntimeSealVerified(true);
          }
          if (data.config && !cloudStatus.connected) {
            const normalized = normalizeAdminSiteConfig(data.config);
            setAdminConfig(normalized);
            saveStoredAdminSiteConfig(normalized);
          }
          if (data.roles && typeof data.roles === 'object') {
            setUserRoles((prev) => ({
              ...(data.roles as Record<string, UserRoleItem>),
              ...prev,
            }));
          }
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setSealCheckDone(true);
      });
    return () => {
      active = false;
    };
  }, [cloudStatus.connected]);

  // Evaluate saved-page / unauthorized-clone status once runtime seal check settles
  useEffect(() => {
    if (typeof window === 'undefined' || !sealCheckDone) return;
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const hasScraperAttrs = Boolean(
      docEl &&
        (docEl.hasAttribute('data-single-file') ||
          Boolean(document.querySelector('[data-single-file], meta[name*="save-page-we" i]'))),
    );
    const sampleHtml = docEl ? docEl.innerHTML.slice(0, 1200) : '';
    const check = detectSavedOrClonedEnvironment({
      protocol: window.location.protocol,
      hostname: window.location.hostname,
      href: window.location.href,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      htmlContent: sampleHtml,
      hasScraperAttrs,
      protectSource: adminConfig.features.protectSource,
      runtimeSealVerified,
    });
    setCloneBlock(check);
  }, [sealCheckDone, runtimeSealVerified, adminConfig.features.protectSource]);

  // Subscribe to global Cloud Admin Site Config (falls back seamlessly to localStorage / server)
  useEffect(() => {
    return subscribeSiteConfig(
      (remoteConfig) => {
        if (remoteConfig) {
          setAdminConfig(remoteConfig);
          saveStoredAdminSiteConfig(remoteConfig);
        }
      },
      setCloudStatus,
    );
  }, []);

  // Subscribe to Cloud Proxy Nodes & Admin Operators
  useEffect(() => {
    return subscribeProxyNodes(setCloudNodes, adminModalOpen && isCloudAdmin);
  }, [adminModalOpen, isCloudAdmin]);

  useEffect(() => {
    if (!adminModalOpen || !isCloudAdmin) {
      setAdminOperators([]);
      return;
    }
    return subscribeAdminOperators(setAdminOperators);
  }, [adminModalOpen, isCloudAdmin]);

  // Subscribe to live chat feed, roles, user directory & DM threads
  useEffect(() => {
    if (activeTab !== 'chat' && !adminModalOpen) return;
    return subscribeChatMessages(setChatMessages);
  }, [activeTab, adminModalOpen]);

  useEffect(() => {
    if (!firebaseUser || (activeTab !== 'chat' && !adminModalOpen)) return;
    return subscribeUserRoles((cloudRoles) => {
      setUserRoles((prev) => ({ ...prev, ...cloudRoles }));
    });
  }, [firebaseUser, activeTab, adminModalOpen]);

  useEffect(() => {
    if ((activeTab !== 'chat' && !adminModalOpen) || !firebaseUser) {
      setDirectoryUsers([]);
      setDmThreads([]);
      return;
    }
    const unsubUsers = subscribeUserDirectory(setDirectoryUsers);
    const unsubThreads = subscribeDmThreads(firebaseUser.uid, setDmThreads);
    return () => {
      unsubUsers();
      unsubThreads();
    };
  }, [activeTab, adminModalOpen, firebaseUser]);

  useEffect(() => {
    if (activeTab !== 'chat' || !firebaseUser || !activeDmThreadId) {
      setDmMessages([]);
      return;
    }
    return subscribeDmMessages(activeDmThreadId, firebaseUser.uid, setDmMessages);
  }, [activeTab, firebaseUser, activeDmThreadId]);

  // Subscribe to Supabase Realtime Presence, Chat Broadcast & Settings Sync
  useEffect(() => {
    const initialHandle =
      firebaseUser?.displayName ||
      serverChatSession?.user.displayName ||
      firebaseUser?.email?.split('@')[0] ||
      'Guest';

    const sub = subscribeSupabaseRealtime(supabaseConfig, {
      sessionId: supabaseClientId,
      handle: initialHandle,
      activeTab,
      onStatus: setSupabaseStatus,
      onChatBroadcast: (incoming) => {
        setSupabaseMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev.slice(-79), incoming];
        });
      },
      onSettingsBroadcast: (incoming) => {
        if (!supabaseConfig.autoSyncSettings) return;
        suppressSupabaseBroadcastRef.current = true;
        if (incoming.theme) {
          setTheme((prev) => normalizeThemeSettings({ ...prev, ...incoming.theme }));
        }
        if (incoming.settings) {
          setSettings((prev) => ({ ...prev, ...incoming.settings }));
        }
        window.setTimeout(() => {
          suppressSupabaseBroadcastRef.current = false;
        }, 60);
      },
      onSiteConfigBroadcast: (incomingConfig) => {
        const normalized = normalizeAdminSiteConfig(incomingConfig);
        setAdminConfig(normalized);
        saveStoredAdminSiteConfig(normalized);
      },
    });
    supabaseUpdaterRef.current = sub.updatePresence;
    return () => {
      supabaseUpdaterRef.current = null;
      sub.unsubscribe();
    };
  }, [supabaseConfig, supabaseClientId]);

  useEffect(() => {
    const handleNow =
      firebaseUser?.displayName ||
      serverChatSession?.user.displayName ||
      firebaseUser?.email?.split('@')[0] ||
      'Guest';
    supabaseUpdaterRef.current?.(handleNow, activeTab);
  }, [activeTab, firebaseUser, serverChatSession]);

  useEffect(() => {
    if (
      !supabaseConfig.enabled ||
      !supabaseConfig.autoSyncSettings ||
      suppressSupabaseBroadcastRef.current
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void broadcastSupabaseSettingsSync(supabaseConfig, {
        senderId: supabaseClientId,
        profileKey: firebaseUser?.uid || serverChatSession?.user.uid || supabaseClientId,
        theme,
        settings,
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [theme, settings, supabaseConfig, supabaseClientId, firebaseUser?.uid, serverChatSession?.user.uid]);

  // Verify stored Express server chat session on boot
  useEffect(() => {
    if (!serverChatSession?.token || isStaticGithubPagesHost()) return;
    let active = true;
    void verifyServerChatSession(serverChatSession.token).then((verified) => {
      if (!active) return;
      if (verified) {
        setServerChatSession((prev) => (prev ? { ...prev, user: verified } : null));
      } else if (!readStoredServerChatSession()) {
        setServerChatSession(null);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const syncServerChatState = useCallback(
    async (overrideToken?: string) => {
      if (isStaticGithubPagesHost()) return;
      const effectiveToken = overrideToken ?? serverChatSession?.token;
      const state = await fetchServerChatState(effectiveToken);
      if (!state) {
        setServerChatConnected(false);
        return;
      }
      setServerChatConnected(true);
      setServerChatMessages(state.messages);
      setServerDirectoryUsers(state.directory);
      setServerDmThreads(state.dmThreads);
    },
    [serverChatSession?.token],
  );

  useEffect(() => {
    void syncServerChatState();
    if (activeTab !== 'chat' && !adminModalOpen) return;
    const timer = window.setInterval(() => {
      void syncServerChatState();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [syncServerChatState, activeTab, adminModalOpen]);

  const syncServerDmMessages = useCallback(async () => {
    if (!serverChatSession?.token || !activeDmThreadId) {
      setServerDmMessages([]);
      return;
    }
    const msgs = await fetchServerDmMessages(activeDmThreadId, serverChatSession.token);
    setServerDmMessages(msgs);
  }, [serverChatSession?.token, activeDmThreadId]);

  useEffect(() => {
    if (activeTab !== 'chat' || firebaseUser || !serverChatSession || !activeDmThreadId) {
      setServerDmMessages([]);
      return;
    }
    void syncServerDmMessages();
    const timer = window.setInterval(() => {
      void syncServerDmMessages();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [activeTab, firebaseUser, serverChatSession, activeDmThreadId, syncServerDmMessages]);

  // Source-code, Save-Page & DevTools shortcut deterrence (admin-toggleable, never blocks inputs or Alt+Shift+A)
  useEffect(() => {
    if (!adminConfig.features.protectSource) return;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return;

    const onContextMenu = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      ev.preventDefault();
    };

    const onDragStart = (ev: DragEvent) => {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      ev.preventDefault();
    };

    const onProtectKey = (ev: KeyboardEvent) => {
      const key = ev.key.toLowerCase();
      if (ev.altKey && ev.shiftKey && key === 'a') return;
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key === '\\') return;
      if ((ev.ctrlKey || ev.metaKey) && key === 'k') return;
      if (ev.shiftKey && ev.key === 'Escape') return;

      const blockedDevTools =
        ev.key === 'F12' ||
        ((ev.ctrlKey || ev.metaKey) &&
          ev.shiftKey &&
          (key === 'i' || key === 'j' || key === 'c' || key === 's')) ||
        ((ev.ctrlKey || ev.metaKey) && (key === 'u' || key === 's' || key === 'p'));

      if (blockedDevTools) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };

    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('dragstart', onDragStart);
    window.addEventListener('keydown', onProtectKey, true);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('dragstart', onDragStart);
      window.removeEventListener('keydown', onProtectKey, true);
    };
  }, [adminConfig.features.protectSource]);

  useEffect(() => {
    ambientAudio.play(soundscape, ambientVolume);
  }, [soundscape, ambientVolume]);

  useEffect(() => {
    return () => ambientAudio.stop();
  }, []);

  // Hidden Admin Keyboard Trigger: Alt + Shift + A (or Ctrl + Shift + \)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const isAltShiftA =
        ev.altKey && ev.shiftKey && ev.key.toLowerCase() === 'a';
      const isCtrlShiftBackslash =
        (ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key === '\\';
      if (isAltShiftA || isCtrlShiftBackslash) {
        ev.preventDefault();
        setAdminModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Merge cloud-synced proxy defaults with visitor local overrides
  const effectiveCorsRelayUrl =
    adminConfig.cloudProxy.enabled &&
    adminConfig.cloudProxy.corsRelayUrl.trim() &&
    settings.corsRelayUrl === DEFAULT_SETTINGS.corsRelayUrl
      ? adminConfig.cloudProxy.corsRelayUrl
      : settings.corsRelayUrl;

  const effectiveWispUrl =
    adminConfig.cloudProxy.enabled &&
    adminConfig.cloudProxy.wispUrl.trim() &&
    settings.wispUrl === DEFAULT_SETTINGS.wispUrl
      ? adminConfig.cloudProxy.wispUrl
      : settings.wispUrl;

  const effectiveCustomProxyUrl =
    settings.customProxyUrl.trim() ||
    (adminConfig.cloudProxy.enabled ? adminConfig.cloudProxy.customProxyUrl.trim() : '');

  const cloudNodesSignature = useMemo(
    () => cloudNodes.map((n) => `${n.id}:${n.url}:${n.enabled}`).join('|'),
    [cloudNodes],
  );

  const runTransportProbe = useCallback(
    (probePublicRelays = false) => {
      setProbing(true);
      initializeProxyTransport(effectiveWispUrl, effectiveCorsRelayUrl, cloudNodes, {
        probePublicRelays,
      })
        .then((status) => {
          setTransportStatus(status);
        })
        .finally(() => {
          setProbing(false);
        });
    },
    [effectiveWispUrl, effectiveCorsRelayUrl, cloudNodesSignature],
  );

  useEffect(() => {
    runTransportProbe(false);
  }, [runTransportProbe]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
    const cloakMeta = TAB_CLOAK_META[settings.tabCloak] || TAB_CLOAK_META.default;
    document.title = cloakMeta.title;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (cloakMeta.iconUrl) {
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = cloakMeta.iconUrl;
    } else if (link) {
      link.removeAttribute('href');
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tiles, JSON.stringify(tiles));
    } catch {
      // ignore
    }
  }, [tiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarkIds));
    } catch {
      // ignore
    }
  }, [bookmarkIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.recentGames, JSON.stringify(recentGameIds));
    } catch {
      // ignore
    }
  }, [recentGameIds]);

  const handleUpdateAdminConfig = useCallback(
    (next: AdminSiteConfig) => {
      setAdminConfig(next);
      saveStoredAdminSiteConfig(next);
      setAnnouncementDismissed(false);
      void broadcastSupabaseSiteConfig(supabaseConfig, next);
    },
    [supabaseConfig],
  );

  const handlePublishCloudConfig = useCallback(
    async (next: AdminSiteConfig) => {
      await publishSiteConfigToCloud(next);
      void broadcastSupabaseSiteConfig(supabaseConfig, next);
    },
    [supabaseConfig],
  );

  // Redirect away from a tab if an operator disables it live
  useEffect(() => {
    if (activeTab === 'apps' && !adminConfig.features.appsEnabled) {
      setActiveTab('home');
    } else if (
      (activeTab === 'games' || activeTab === 'player') &&
      !adminConfig.features.gamesEnabled
    ) {
      setActiveTab('home');
    } else if (activeTab === 'chat' && !adminConfig.features.chatEnabled) {
      setActiveTab('home');
    } else if (activeTab === 'settings' && !adminConfig.features.settingsEnabled) {
      setActiveTab('home');
    }
  }, [activeTab, adminConfig.features]);

  const handleDismissWelcome = useCallback((nextTab?: PortalTab) => {
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch {
      // ignore storage quota errors
    }
    setWelcomeOpen(false);
    if (nextTab) {
      setActiveTab(nextTab);
    }
  }, []);

  const handleResetUserData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.settings);
      localStorage.removeItem(STORAGE_KEYS.tiles);
      localStorage.removeItem(STORAGE_KEYS.bookmarks);
      localStorage.removeItem(STORAGE_KEYS.recentGames);
      localStorage.removeItem(WELCOME_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSettings(DEFAULT_SETTINGS);
    setTiles(DEFAULT_TILES);
    setBookmarkIds([]);
    setRecentGameIds([]);
    setBrowserTabs([]);
    setActiveBrowserTabId('');
    setActiveGame(null);
    setActiveTab('home');
    setWelcomeOpen(true);
  }, []);

  const navigateToTab = useCallback(
    (nextTab: PortalTab) => {
      if (nextTab === activeTab) return;
      if (nextTab === 'apps' && !adminConfig.features.appsEnabled) return;
      if (
        (nextTab === 'games' || nextTab === 'player') &&
        !adminConfig.features.gamesEnabled
      ) {
        return;
      }
      if (nextTab === 'chat' && !adminConfig.features.chatEnabled) return;
      if (nextTab === 'settings' && !adminConfig.features.settingsEnabled) return;

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      setActiveTab(nextTab);
    },
    [activeTab, adminConfig.features],
  );

  const openUrlInProxyBrowser = (targetUrl: string, title: string) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newTab: BrowserTabItem = {
      id,
      title,
      targetUrl,
      history: [targetUrl],
      historyIndex: 0,
    };
    setBrowserTabs((prev) => [...prev, newTab]);
    setActiveBrowserTabId(id);
    navigateToTab('browser');
  };

  const handleSubmitHeroSearch = (rawInput: string) => {
    const trimmed = rawInput.trim().toLowerCase();
    if (trimmed === 'lux://admin') {
      setAdminModalOpen(true);
      return;
    }
    if (trimmed === 'lux://movies') {
      navigateToTab('movies');
      return;
    }
    if (trimmed === 'lux://music') {
      navigateToTab('music');
      return;
    }
    if (trimmed === 'lux://ai') {
      navigateToTab('ai');
      return;
    }
    if (trimmed === 'lux://winvm' || trimmed === 'lux://vm') {
      navigateToTab('winvm');
      return;
    }
    if (trimmed === 'lux://linkgen' || trimmed === 'lux://links') {
      navigateToTab('linkgen');
      return;
    }
    const resolved = buildTargetUrl(rawInput, settings.searchEngine);
    if (!resolved) return;
    openUrlInProxyBrowser(resolved.targetUrl, resolved.displayTitle);
  };

  const handleLaunchTile = (tile: QuickTile) => {
    if (tile.kind === 'movies' || tile.url === 'lux://movies') {
      navigateToTab('movies');
      return;
    }
    if (tile.kind === 'winvm' || tile.url === 'lux://winvm') {
      navigateToTab('winvm');
      return;
    }
    if (tile.url === 'lux://linkgen') {
      navigateToTab('linkgen');
      return;
    }
    openUrlInProxyBrowser(tile.url, tile.label);
  };

  const handleOpenApp = (app: AppItem) => {
    if (app.url === 'lux://winvm') {
      navigateToTab('winvm');
      return;
    }
    openUrlInProxyBrowser(app.url, app.title);
  };

  const handleAddNewBrowserTab = () => {
    const engineMeta = SEARCH_ENGINE_TEMPLATES[settings.searchEngine];
    openUrlInProxyBrowser(engineMeta.homeUrl, engineMeta.label);
  };

  const handleCloseBrowserTab = (tabId: string) => {
    setBrowserTabs((prev) => {
      const remaining = prev.filter((t) => t.id !== tabId);
      if (remaining.length === 0) {
        setActiveBrowserTabId('');
        navigateToTab('home');
      } else if (activeBrowserTabId === tabId) {
        setActiveBrowserTabId(remaining[remaining.length - 1].id);
      }
      return remaining;
    });
  };

  const handleNavigateBrowserTab = useCallback(
    (tabId: string, nextUrl: string, title?: string) => {
      if (nextUrl.trim().toLowerCase() === 'lux://admin') {
        setAdminModalOpen(true);
        return;
      }
      setBrowserTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab;
          const slicedHistory = tab.history.slice(0, tab.historyIndex + 1);
          const nextHistory = [...slicedHistory, nextUrl];
          let derivedTitle = title;
          if (!derivedTitle) {
            try {
              derivedTitle = new URL(nextUrl).hostname;
            } catch {
              derivedTitle = nextUrl;
            }
          }
          return {
            ...tab,
            title: derivedTitle,
            targetUrl: nextUrl,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
          };
        }),
      );
    },
    [],
  );

  const handleBrowserHistoryStep = (tabId: string, delta: -1 | 1) => {
    setBrowserTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== tabId) return tab;
        const nextIdx = Math.max(
          0,
          Math.min(tab.history.length - 1, tab.historyIndex + delta),
        );
        const nextUrl = tab.history[nextIdx];
        let nextTitle = tab.title;
        try {
          nextTitle = new URL(nextUrl).hostname;
        } catch {
          nextTitle = nextUrl;
        }
        return {
          ...tab,
          targetUrl: nextUrl,
          title: nextTitle,
          historyIndex: nextIdx,
        };
      }),
    );
  };

  const handlePlayGame = useCallback(
    (game: CatalogGame) => {
      setActiveGame(game);
      setRecentGameIds((prev) =>
        [game.id, ...prev.filter((id) => id !== game.id)].slice(0, 16),
      );
      navigateToTab('player');
    },
    [navigateToTab],
  );

  const handleAddTile = (label: string, url: string) => {
    const newTile: QuickTile = {
      id: `custom-${Date.now()}`,
      label,
      url,
      kind: 'custom',
    };
    setTiles((prev) => [...prev.slice(0, 5), newTile]);
  };

  const handleRemoveTile = (tileId: string) => {
    setTiles((prev) => prev.filter((t) => !(t.id === tileId && t.kind === 'custom')));
  };

  const handleToggleBookmark = (game: CatalogGame) => {
    setBookmarkIds((prev) =>
      prev.includes(game.id) ? prev.filter((id) => id !== game.id) : [...prev, game.id],
    );
  };

  const visibleGames = useMemo(
    () => filterVisibleCatalogGames(gamesCatalog, adminConfig.disabledGameIds),
    [gamesCatalog, adminConfig.disabledGameIds],
  );

  const pinnedGames = useMemo(
    () => getPinnedCatalogGames(visibleGames, adminConfig.pinnedGameIds),
    [visibleGames, adminConfig.pinnedGameIds],
  );

  const bookmarkedGames = useMemo(
    () => visibleGames.filter((g) => bookmarkIds.includes(g.id)),
    [visibleGames, bookmarkIds],
  );

  const gta3Game = useMemo(
    () =>
      visibleGames.find((g) => /grand theft auto\s*3/i.test(g.title)) || null,
    [visibleGames],
  );

  const handlePlayRandomGame = useCallback(() => {
    if (visibleGames.length === 0) return;
    const picked = visibleGames[Math.floor(Math.random() * visibleGames.length)];
    if (picked) {
      handlePlayGame(picked);
    }
  }, [visibleGames, handlePlayGame]);

  const handleTriggerPanic = useCallback(() => {
    setSettings((prev) => ({ ...prev, tabCloak: 'drive' }));
    try {
      window.location.replace('https://classroom.google.com');
    } catch {
      window.location.href = 'https://classroom.google.com';
    }
  }, []);

  useEffect(() => {
    const onGlobalKey = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setCommandPaletteOpen((v) => !v);
      } else if (ev.shiftKey && ev.key === 'Escape') {
        ev.preventDefault();
        handleTriggerPanic();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [handleTriggerPanic]);

  const activeChatUser: ChatUserIdentity | null =
    firebaseUser ?? serverChatSession?.user ?? null;

  const mergedChatMessages = useMemo(
    () => mergeChatMessages(chatMessages, [...serverChatMessages, ...supabaseMessages]),
    [chatMessages, serverChatMessages, supabaseMessages],
  );

  const mergedDirectoryUsers = useMemo(
    () => mergeDirectoryUsers(directoryUsers, serverDirectoryUsers),
    [directoryUsers, serverDirectoryUsers],
  );

  const effectiveDmThreads = firebaseUser ? dmThreads : serverDmThreads;
  const effectiveDmMessages = firebaseUser ? dmMessages : serverDmMessages;

  const resolvedThemeMode = resolveEffectiveThemeMode(theme.mode);

  const handleToggleThemeMode = useCallback(() => {
    setTheme((prev) => {
      const currentEffective = resolveEffectiveThemeMode(prev.mode);
      if (currentEffective === 'dark') {
        const next = getPresetThemeSettings('alabaster-quartz', prev);
        return { ...next, mode: 'light' };
      }
      const next = getPresetThemeSettings('arctic-frost', prev);
      return { ...next, mode: 'dark' };
    });
  }, []);

  const handleChatSignUp = useCallback(
    async (username: string, password: string) => {
      const uCheck = validateChatUsername(username);
      if (!uCheck.ok) throw new Error(uCheck.error || 'Invalid username.');
      const pCheck = validateChatPassword(password);
      if (!pCheck.ok) throw new Error(pCheck.error || 'Invalid password.');

      const hasBackend = await isBackendAvailable(true);
      if (hasBackend) {
        const session = await signUpServerChatUser(username, password);
        setServerChatSession(session);
        await syncServerChatState(session.token);
        return;
      }

      await signUpChatUser(username, password);
    },
    [syncServerChatState],
  );

  const handleChatSignIn = useCallback(
    async (username: string, password: string) => {
      const uCheck = validateChatUsername(username);
      if (!uCheck.ok) throw new Error(uCheck.error || 'Invalid username.');
      const pCheck = validateChatPassword(password);
      if (!pCheck.ok) throw new Error(pCheck.error || 'Invalid password.');

      const hasBackend = await isBackendAvailable(true);
      if (hasBackend) {
        const session = await signInServerChatUser(username, password);
        setServerChatSession(session);
        await syncServerChatState(session.token);
        return;
      }

      await signInChatUser(username, password);
    },
    [syncServerChatState],
  );

  const handleChatSignOut = useCallback(async () => {
    clearStoredServerChatSession();
    setServerChatSession(null);
    setServerDmThreads([]);
    setServerDmMessages([]);
    setActiveDmThreadId(null);
    if (firebaseUser) {
      await signOutFirebase();
    }
  }, [firebaseUser]);

  const resolvedMyChatRole: ChatMessageRole = isCloudAdmin
    ? 'operator'
    : activeChatUser && userRoles[activeChatUser.uid]?.role
      ? (userRoles[activeChatUser.uid].role as ChatMessageRole)
      : 'member';

  const handleSendChatMessage = useCallback(
    async (
      handle: string,
      text: string,
      replyTo?: { handle: string; text: string } | null,
    ) => {
      const createdAtMs = Date.now();
      const sbPayload: ChatMessageItem = {
        id: `sb_${createdAtMs}_${Math.random().toString(36).slice(2, 6)}`,
        authorUid: firebaseUser?.uid || serverChatSession?.user.uid || supabaseClientId,
        handle,
        text,
        role: resolvedMyChatRole,
        ...(replyTo?.handle ? { replyToHandle: replyTo.handle } : {}),
        ...(replyTo?.text ? { replyToText: replyTo.text } : {}),
        createdAtMs,
      };
      if (firebaseUser) {
        await sendChatMessageToCloud(handle, text, resolvedMyChatRole, replyTo);
        void broadcastSupabaseChatMessage(supabaseConfig, sbPayload);
        return;
      }
      if (!serverChatSession?.token) {
        throw new Error('Log in or sign up to post in the live chatroom.');
      }
      await sendServerChatMessage({
        token: serverChatSession.token,
        handle,
        text,
        role: resolvedMyChatRole,
        replyTo,
      });
      void broadcastSupabaseChatMessage(supabaseConfig, sbPayload);
      await syncServerChatState(serverChatSession.token);
    },
    [
      firebaseUser,
      serverChatSession?.token,
      serverChatSession?.user.uid,
      resolvedMyChatRole,
      syncServerChatState,
      supabaseConfig,
      supabaseClientId,
    ],
  );

  const handleDeleteAnyChatMessage = useCallback(
    async (messageId: string) => {
      if (messageId.startsWith('srv_') || !firebaseUser) {
        await deleteServerChatMessage(
          messageId,
          serverChatSession?.token,
          readServerAdminToken(),
        );
        await syncServerChatState(serverChatSession?.token);
        return;
      }
      await deleteChatMessageInCloud(messageId);
    },
    [firebaseUser, serverChatSession?.token, syncServerChatState],
  );

  const handleSendDmMessage = useCallback(
    async (input: {
      myHandle: string;
      targetUid: string;
      targetHandle: string;
      text: string;
      replyTo?: { handle: string; text: string } | null;
    }) => {
      if (firebaseUser) {
        return sendDmMessageToCloud(input);
      }
      if (!serverChatSession?.token) {
        throw new Error('Log in or sign up to send direct messages.');
      }
      const tid = await sendServerDmMessage({
        token: serverChatSession.token,
        myUid: serverChatSession.user.uid,
        myHandle: input.myHandle,
        targetUid: input.targetUid,
        targetHandle: input.targetHandle,
        text: input.text,
        replyTo: input.replyTo,
      });
      await syncServerChatState(serverChatSession.token);
      const msgs = await fetchServerDmMessages(tid, serverChatSession.token);
      setServerDmMessages(msgs);
      return tid;
    },
    [firebaseUser, serverChatSession, syncServerChatState],
  );

  const handleDeleteDmMessage = useCallback(
    async (threadId: string, messageId: string) => {
      if (firebaseUser) {
        await deleteDmMessageInCloud(threadId, messageId);
        return;
      }
      if (!serverChatSession?.token) {
        throw new Error('Sign in required to delete messages.');
      }
      await deleteServerDmMessage(threadId, messageId, serverChatSession.token);
      await syncServerDmMessages();
      await syncServerChatState(serverChatSession.token);
    },
    [firebaseUser, serverChatSession?.token, syncServerDmMessages, syncServerChatState],
  );

  if (cloneBlock.blocked) {
    return (
      <div className="min-h-screen w-full bg-black text-[#F5F8FF] flex items-center justify-center p-6">
        <div className="lux-card max-w-md w-full rounded-2xl p-6 text-center flex flex-col gap-3">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-red-400 font-semibold">
            Protected Portal
          </p>
          <h1 className="text-xl font-semibold text-white">
            Unauthorized Copy Blocked
          </h1>
          <p className="text-xs text-[#B5B2CC] leading-relaxed">
            {cloneBlock.message}
          </p>
        </div>
      </div>
    );
  }

  if (adminConfig.lockdownEnabled) {
    return (
      <>
        <LockdownScreen
          title={adminConfig.lockdownTitle}
          message={adminConfig.lockdownMessage}
        />
        {adminModalOpen && (
          <AdminConsoleModal
            config={adminConfig}
            games={gamesCatalog}
            cloudNodes={cloudNodes}
            chatMessages={mergedChatMessages}
            directoryUsers={mergedDirectoryUsers}
            userRoles={userRoles}
            adminOperators={adminOperators}
            firebaseUser={firebaseUser}
            isCloudAdmin={isCloudAdmin}
            cloudStatus={cloudStatus}
            onUpdateConfig={handleUpdateAdminConfig}
            onPublishToCloud={handlePublishCloudConfig}
            onSignInGoogle={async () => {
              await signInWithGooglePopup();
            }}
            onSignInGoogleRedirect={signInWithGoogleRedirectFallback}
            onSignOutFirebase={signOutFirebase}
            onCreateProxyNode={createProxyNodeInCloud}
            onToggleProxyNode={toggleProxyNodeInCloud}
            onDeleteProxyNode={deleteProxyNodeInCloud}
            onDeleteChatMessage={handleDeleteAnyChatMessage}
            onPurgeChatMessages={purgeChatMessagesInCloud}
            onSetUserRole={setUserRoleInCloud}
            onRemoveUserRole={removeUserRoleInCloud}
            onAddAdminOperator={addAdminOperatorInCloud}
            onRemoveAdminOperator={removeAdminOperatorInCloud}
            onServerRolesUpdated={setUserRoles}
            onConfigSyncedFromServer={handleUpdateAdminConfig}
            onResetUserData={handleResetUserData}
            onClose={() => setAdminModalOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <div
      data-active-tab={activeTab}
      className={`lux-ambient-canvas relative min-h-screen w-full flex text-[var(--lux-text)] overflow-x-hidden ${
        !theme.smoothTransitions ? 'lux-no-transitions' : ''
      }`}
    >
      <InteractiveBackdrop
        paused={welcomeOpen}
        waveStyle={theme.waveStyle}
        waveSpeed={theme.waveSpeed}
        showConstellation={theme.showConstellation}
        showBokehSparks={theme.showBokehSparks}
      />

      <PixelCatCompanion
        enabled={theme.pixelCatEnabled && !welcomeOpen}
        pace={theme.pixelCatPace}
        size={theme.pixelCatSize}
        idleStyle={theme.pixelCatIdleStyle}
      />

      <div className="relative z-10 md:sticky md:top-0 md:h-screen shrink-0 flex">
        <SidebarRail
          activeTab={activeTab}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          tiles={tiles}
          browserTabs={browserTabs}
          activeBrowserTabId={activeBrowserTabId}
          appsEnabled={adminConfig.features.appsEnabled}
          gamesEnabled={adminConfig.features.gamesEnabled}
          chatEnabled={adminConfig.features.chatEnabled}
          settingsEnabled={adminConfig.features.settingsEnabled}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onSelectTab={navigateToTab}
          onSelectBrowserTab={(tabId) => {
            setActiveBrowserTabId(tabId);
            navigateToTab('browser');
          }}
          onCloseBrowserTab={handleCloseBrowserTab}
          onAddNewBrowserTab={handleAddNewBrowserTab}
          onLaunchTile={handleLaunchTile}
          onRemoveTile={handleRemoveTile}
          onOpenNewTileModal={() => setAddTileOpen(true)}
          onOpenTools={() => setToolsModalOpen(true)}
          onOpenPromo={() => setPromoModalOpen(true)}
          onTriggerHiddenAdmin={() => setAdminModalOpen(true)}
        />
      </div>

      <div className="relative z-10 flex-1 flex flex-col min-w-0 min-h-screen justify-between">
        <TopBar
          activeTab={activeTab}
          browserTabs={browserTabs}
          activeBrowserTabId={activeBrowserTabId}
          settingsEnabled={adminConfig.features.settingsEnabled}
          aboutBlankEnabled={adminConfig.features.aboutBlankEnabled}
          resolvedThemeMode={resolvedThemeMode}
          visualizerMode={theme.visualizerMode}
          visualizerSensitivity={theme.visualizerSensitivity}
          onToggleThemeMode={handleToggleThemeMode}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onSelectTab={navigateToTab}
          onSelectBrowserTab={(tabId) => {
            setActiveBrowserTabId(tabId);
            navigateToTab('browser');
          }}
          onSubmitOmnibox={handleSubmitHeroSearch}
          onOpenCloak={() =>
            setInfoModal({
              mode: 'cloak',
              title: 'about:blank Cloak',
            })
          }
          onOpenPromo={() => setPromoModalOpen(true)}
        />

        {adminConfig.announcement.enabled &&
          adminConfig.announcement.text.trim() &&
          (!announcementDismissed || adminConfig.announcement.pinned) && (
            <AnnouncementBanner
              text={adminConfig.announcement.text}
              tone={adminConfig.announcement.tone}
              pinned={adminConfig.announcement.pinned}
              dismissible={adminConfig.announcement.dismissible}
              onDismiss={() => setAnnouncementDismissed(true)}
            />
          )}

        <main className="flex-1 flex flex-col min-w-0">
          {activeTab === 'home' && (
            <HomeView
              tiles={tiles}
              gamesCount={visibleGames.length}
              games={visibleGames}
              apps={APPS_CATALOG}
              visualizerMode={theme.visualizerMode}
              visualizerSensitivity={theme.visualizerSensitivity}
              onSubmitSearch={handleSubmitHeroSearch}
              onLaunchTile={handleLaunchTile}
              onRemoveTile={handleRemoveTile}
              onOpenNewTileModal={() => setAddTileOpen(true)}
              onPlayGame={handlePlayGame}
              onOpenApp={handleOpenApp}
              onOpenGames={() => navigateToTab('games')}
              onNavigateTab={navigateToTab}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenPromo={() => setPromoModalOpen(true)}
            />
          )}

        {activeTab === 'games' && adminConfig.features.gamesEnabled && (
          <GamesView
            games={visibleGames}
            pinnedGames={pinnedGames}
            bookmarkIds={bookmarkIds}
            recentGameIds={recentGameIds}
            onPlayGame={handlePlayGame}
            onToggleBookmark={handleToggleBookmark}
            onOpenRandomGame={handlePlayRandomGame}
          />
        )}

        {activeTab === 'apps' && adminConfig.features.appsEnabled && (
          <AppsView
            apps={APPS_CATALOG}
            aboutBlankEnabled={adminConfig.features.aboutBlankEnabled}
            onOpenApp={handleOpenApp}
          />
        )}

        {activeTab === 'movies' && (
          <MoviesView
            onOpenExternalUrl={(url, title) => openUrlInProxyBrowser(url, title)}
          />
        )}

        {activeTab === 'music' && (
          <MusicView
            visualizerMode={theme.visualizerMode}
            visualizerSensitivity={theme.visualizerSensitivity}
            onChangeVisualizerMode={(mode) =>
              setTheme((prev) => ({ ...prev, visualizerMode: mode }))
            }
          />
        )}

        {activeTab === 'ai' && <AiAssistantView />}

        {activeTab === 'winvm' && (
          <WindowsVmView
            gta3Game={gta3Game}
            onPlayGta3={() => {
              if (gta3Game) {
                handlePlayGame(gta3Game);
              } else {
                navigateToTab('games');
              }
            }}
            onOpenExternalUrl={(url, title) => openUrlInProxyBrowser(url, title)}
            onBackHome={() => navigateToTab('home')}
          />
        )}

        {activeTab === 'linkgen' && <LinkgenView />}

        {activeTab === 'chat' && adminConfig.features.chatEnabled && (
          <ChatroomView
            messages={mergedChatMessages}
            dmThreads={effectiveDmThreads}
            dmMessages={effectiveDmMessages}
            directoryUsers={mergedDirectoryUsers}
            userRoles={userRoles}
            slowmodeSeconds={adminConfig.features.chatSlowmodeSeconds}
            activeDmThreadId={activeDmThreadId}
            chatLocked={adminConfig.features.chatLocked}
            firebaseUser={activeChatUser}
            isCloudAdmin={isCloudAdmin}
            cloudStatus={cloudStatus}
            serverConnected={serverChatConnected}
            supabaseConnected={supabaseStatus.connected}
            supabaseOnlineCount={supabaseStatus.onlineCount}
            onSignInUser={handleChatSignIn}
            onSignUpUser={handleChatSignUp}
            onSignInGoogle={async () => {
              await signInWithGooglePopup();
            }}
            onSignOut={handleChatSignOut}
            onSendMessage={handleSendChatMessage}
            onDeleteMessage={handleDeleteAnyChatMessage}
            onSelectDmThread={setActiveDmThreadId}
            onSendDmMessage={handleSendDmMessage}
            onDeleteDmMessage={handleDeleteDmMessage}
            onUpdateDisplayHandle={(nextHandle) => {
              if (firebaseUser) {
                void upsertUserDirectoryEntry(nextHandle);
              } else if (serverChatSession?.token) {
                void updateServerChatHandle(serverChatSession.token, nextHandle);
              }
            }}
          />
        )}

        {activeTab === 'settings' && adminConfig.features.settingsEnabled && (
          <SettingsView
            settings={settings}
            theme={theme}
            transportStatus={transportStatus}
            probing={probing}
            soundscape={soundscape}
            ambientVolume={ambientVolume}
            onProbeTransport={() => runTransportProbe(true)}
            onUpdateSettings={setSettings}
            onUpdateTheme={setTheme}
            onChangeSoundscape={setSoundscape}
            onChangeAmbientVolume={setAmbientVolume}
          />
        )}

        {activeTab === 'browser' && (
          <ProxyBrowserView
            tabs={browserTabs}
            activeTabId={activeBrowserTabId}
            proxyEngine={settings.proxyEngine}
            corsRelayUrl={effectiveCorsRelayUrl}
            customProxyUrl={effectiveCustomProxyUrl}
            cloudNodes={cloudNodes}
            searchEngine={settings.searchEngine}
            tabCloak={settings.tabCloak}
            aboutBlankEnabled={adminConfig.features.aboutBlankEnabled}
            transportStatus={transportStatus}
            onSelectTab={setActiveBrowserTabId}
            onCloseTab={handleCloseBrowserTab}
            onAddNewTab={handleAddNewBrowserTab}
            onNavigateTab={handleNavigateBrowserTab}
            onHistoryStep={handleBrowserHistoryStep}
            onChangeEngine={(engine) =>
              setSettings((prev) => ({ ...prev, proxyEngine: engine }))
            }
            onConfigureCustomProxy={(proxyUrl) =>
              setSettings((prev) => ({
                ...prev,
                proxyEngine: 'custom',
                customProxyUrl: proxyUrl,
              }))
            }
            onChangeTabCloak={(tabCloak) =>
              setSettings((prev) => ({ ...prev, tabCloak }))
            }
            onOpenSettings={() => navigateToTab('settings')}
            onBackHome={() => navigateToTab('home')}
          />
        )}

        {activeTab === 'player' && activeGame && adminConfig.features.gamesEnabled && (
          <GamePlayerView
            game={activeGame}
            tabCloak={settings.tabCloak}
            corsRelayUrl={effectiveCorsRelayUrl}
            cloudNodes={cloudNodes}
            builtinRelayOnline={transportStatus.builtinRelayOnline}
            aboutBlankEnabled={adminConfig.features.aboutBlankEnabled}
            disableAds={adminConfig.features.disableAds}
            isBookmarked={bookmarkIds.includes(activeGame.id)}
            onChangeTabCloak={(tabCloak) =>
              setSettings((prev) => ({ ...prev, tabCloak }))
            }
            onToggleBookmark={handleToggleBookmark}
            onBackToGames={() => navigateToTab('games')}
          />
        )}
        </main>

        <FooterBar
          healthState={probing ? 'testing' : transportStatus.healthState}
          modeLabel={probing ? 'Testing...' : transportStatus.modeLabel}
          aboutBlankEnabled={adminConfig.features.aboutBlankEnabled}
          settingsEnabled={adminConfig.features.settingsEnabled}
          ambientActive={soundscape !== 'off'}
          supabaseOnlineCount={supabaseStatus.onlineCount}
          supabaseConnected={supabaseStatus.connected}
          onOpenSettings={() => navigateToTab('settings')}
          onOpenTools={() => setToolsModalOpen(true)}
          onOpenCloak={() =>
            setInfoModal({
              mode: 'cloak',
              title: 'about:blank Cloak',
            })
          }
          onOpenBookmarks={() =>
            setInfoModal({
              mode: 'bookmarks',
              title: `Bookmarks (${bookmarkedGames.length})`,
            })
          }
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onTriggerPanic={handleTriggerPanic}
        />
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        games={visibleGames}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigateTab={navigateToTab}
        onPlayGame={handlePlayGame}
        onOpenRandomGame={handlePlayRandomGame}
        onOpenTools={() => setToolsModalOpen(true)}
        onOpenExternalUrl={(url, title) => openUrlInProxyBrowser(url, title)}
        onSelectThemePreset={(presetId: Exclude<ThemePresetId, 'custom'>) =>
          setTheme((prev) => getPresetThemeSettings(presetId, prev))
        }
        onTriggerPanic={handleTriggerPanic}
        onOpenPromo={() => setPromoModalOpen(true)}
      />

      <ToolsModal
        open={toolsModalOpen}
        soundscape={soundscape}
        volume={ambientVolume}
        tabCloak={settings.tabCloak}
        visualizerMode={theme.visualizerMode}
        visualizerSensitivity={theme.visualizerSensitivity}
        onChangeSoundscape={setSoundscape}
        onChangeVolume={setAmbientVolume}
        onChangeTabCloak={(tabCloak) =>
          setSettings((prev) => ({ ...prev, tabCloak }))
        }
        onClose={() => setToolsModalOpen(false)}
      />

      {addTileOpen && (
        <AddTileModal onAdd={handleAddTile} onClose={() => setAddTileOpen(false)} />
      )}

      {infoModal && (
        <PortalInfoModal
          mode={infoModal.mode}
          title={infoModal.title}
          bookmarks={bookmarkedGames}
          onPlayBookmarked={(game) => {
            setInfoModal(null);
            handlePlayGame(game);
          }}
          onActivateCloak={() =>
            setSettings((prev) => ({ ...prev, tabCloak: 'drive' }))
          }
          onLaunchAboutBlankPortal={() =>
            launchInAboutBlank(
              resolveSafePortalHref(),
              TAB_CLOAK_TITLES.drive,
            )
          }
          onClose={() => setInfoModal(null)}
        />
      )}

      {adminModalOpen && (
        <AdminConsoleModal
          config={adminConfig}
          games={gamesCatalog}
          cloudNodes={cloudNodes}
          chatMessages={mergedChatMessages}
          directoryUsers={mergedDirectoryUsers}
          userRoles={userRoles}
          adminOperators={adminOperators}
          firebaseUser={firebaseUser}
          isCloudAdmin={isCloudAdmin}
          cloudStatus={cloudStatus}
          onUpdateConfig={handleUpdateAdminConfig}
          onPublishToCloud={handlePublishCloudConfig}
          onSignInGoogle={async () => {
            await signInWithGooglePopup();
          }}
          onSignInGoogleRedirect={signInWithGoogleRedirectFallback}
          onSignOutFirebase={signOutFirebase}
          onCreateProxyNode={createProxyNodeInCloud}
          onToggleProxyNode={toggleProxyNodeInCloud}
          onDeleteProxyNode={deleteProxyNodeInCloud}
          onDeleteChatMessage={handleDeleteAnyChatMessage}
          onPurgeChatMessages={purgeChatMessagesInCloud}
          onSetUserRole={setUserRoleInCloud}
          onRemoveUserRole={removeUserRoleInCloud}
          onAddAdminOperator={addAdminOperatorInCloud}
          onRemoveAdminOperator={removeAdminOperatorInCloud}
          onServerRolesUpdated={setUserRoles}
          onConfigSyncedFromServer={handleUpdateAdminConfig}
          onResetUserData={handleResetUserData}
          onClose={() => setAdminModalOpen(false)}
        />
      )}

      <WelcomeGreetingModal
        open={welcomeOpen}
        theme={theme}
        tabCloak={settings.tabCloak}
        gamesCount={visibleGames.length}
        onSelectTheme={setTheme}
        onSelectTabCloak={(tabCloak) =>
          setSettings((prev) => ({ ...prev, tabCloak }))
        }
        onEnterPortal={(startTab) => handleDismissWelcome(startTab)}
        onDismiss={() => handleDismissWelcome()}
      />

      <PromoVideoModal
        open={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
      />
    </div>
  );
}
