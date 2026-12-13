import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Clock,
  Cloud,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  Sliders,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { isFirebaseConfigured } from '../firebase';
import {
  DEFAULT_ADMIN_SITE_CONFIG,
  ROLE_BADGE_STYLES,
  USER_ROLE_META,
  clearAdminSession,
  clearServerAdminToken,
  clearStoredVault,
  computeNextLockoutState,
  createAdminSession,
  createAdminVaultRecord,
  getRemainingLockoutSeconds,
  readActiveAdminSession,
  readLockoutState,
  readServerAdminToken,
  readStoredVault,
  saveLockoutState,
  saveServerAdminToken,
  saveStoredVault,
  verifyPasscodeAgainstVault,
  type AdminLockoutState,
  type AdminSessionState,
  type AdminSiteConfig,
  type AnnouncementTone,
  type RoleBadgeColor,
  type UserRoleId,
} from '../utils/adminAuth';
import type {
  AdminOperatorItem,
  ChatMessageItem,
  CloudSyncStatus,
  DirectoryUserItem,
  UserRoleItem,
} from '../utils/firebaseSync';
import type { CatalogGame } from '../utils/gamesCatalog';
import { isStaticGithubPagesHost, type CloudProxyNode, type CloudProxyNodeKind } from '../utils/proxyEngine';

type AdminConsoleTab = 'policy' | 'team' | 'proxies' | 'catalog' | 'chat' | 'vault';

interface AdminConsoleModalProps {
  config: AdminSiteConfig;
  games: CatalogGame[];
  cloudNodes: CloudProxyNode[];
  chatMessages: ChatMessageItem[];
  directoryUsers: DirectoryUserItem[];
  userRoles: Record<string, UserRoleItem>;
  adminOperators: AdminOperatorItem[];
  firebaseUser: User | null;
  isCloudAdmin: boolean;
  cloudStatus: CloudSyncStatus;
  onUpdateConfig: (next: AdminSiteConfig) => void;
  onPublishToCloud: (next: AdminSiteConfig) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignInGoogleRedirect: () => Promise<void>;
  onSignOutFirebase: () => Promise<void>;
  onCreateProxyNode: (input: {
    label: string;
    kind: CloudProxyNodeKind;
    url: string;
    priority: number;
  }) => Promise<void>;
  onToggleProxyNode: (node: CloudProxyNode) => Promise<void>;
  onDeleteProxyNode: (nodeId: string) => Promise<void>;
  onDeleteChatMessage: (messageId: string) => Promise<void>;
  onPurgeChatMessages: (messageIds: string[]) => Promise<void>;
  onSetUserRole: (input: {
    uid: string;
    role: UserRoleId;
    customTitle?: string;
    badgeColor?: RoleBadgeColor;
  }) => Promise<void>;
  onRemoveUserRole: (uid: string) => Promise<void>;
  onAddAdminOperator: (input: { uid: string; label: string }) => Promise<void>;
  onRemoveAdminOperator: (uid: string) => Promise<void>;
  onServerRolesUpdated?: (roles: Record<string, UserRoleItem>) => void;
  onConfigSyncedFromServer?: (config: AdminSiteConfig) => void;
  onResetUserData: () => void;
  onClose: () => void;
}

const TONE_OPTIONS: Array<{ value: AnnouncementTone; label: string }> = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'silver', label: 'Silver' },
  { value: 'amber', label: 'Amber' },
  { value: 'alert', label: 'Alert' },
];

const SLOWMODE_PRESETS = [
  { seconds: 0, label: 'Off' },
  { seconds: 1, label: '1s' },
  { seconds: 2, label: '2s' },
  { seconds: 5, label: '5s' },
  { seconds: 10, label: '10s' },
  { seconds: 15, label: '15s' },
  { seconds: 30, label: '30s' },
  { seconds: 60, label: '60s' },
];

const ROLE_OPTIONS: UserRoleId[] = [
  'owner',
  'admin',
  'moderator',
  'vip',
  'supporter',
  'member',
  'muted',
];

const BADGE_COLORS: RoleBadgeColor[] = [
  'purple',
  'rose',
  'amber',
  'emerald',
  'sky',
  'zinc',
  'red',
];

const NODE_KINDS: Array<{ value: CloudProxyNodeKind; label: string }> = [
  { value: 'firebase-proxy', label: 'Firebase Function' },
  { value: 'worker', label: 'Cloudflare Worker' },
  { value: 'cors-relay', label: 'CORS Relay' },
  { value: 'wisp', label: 'Wisp Socket' },
  { value: 'bare', label: 'Bare Server' },
  { value: 'uv', label: 'Ultraviolet' },
  { value: 'scramjet', label: 'Scramjet' },
];

export function AdminConsoleModal({
  config,
  games,
  cloudNodes,
  chatMessages,
  directoryUsers,
  userRoles,
  adminOperators,
  firebaseUser,
  isCloudAdmin,
  cloudStatus,
  onUpdateConfig,
  onPublishToCloud,
  onSignInGoogle,
  onSignInGoogleRedirect,
  onSignOutFirebase,
  onCreateProxyNode,
  onToggleProxyNode,
  onDeleteProxyNode,
  onDeleteChatMessage,
  onPurgeChatMessages,
  onSetUserRole,
  onRemoveUserRole,
  onAddAdminOperator,
  onRemoveAdminOperator,
  onServerRolesUpdated,
  onConfigSyncedFromServer,
  onResetUserData,
  onClose,
}: AdminConsoleModalProps) {
  const [vault, setVault] = useState(() => readStoredVault());
  const [session, setSession] = useState<AdminSessionState | null>(() =>
    readActiveAdminSession(),
  );
  const [lockout, setLockout] = useState<AdminLockoutState>(() => readLockoutState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState<AdminConsoleTab>('policy');

  // Local vault gate inputs
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Cloud & Express server sync state
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [cloudNoticeTone, setCloudNoticeTone] = useState<'info' | 'ok' | 'error'>('info');
  const [publishingCloud, setPublishingCloud] = useState(false);
  const [authActionBusy, setAuthActionBusy] = useState(false);
  const [serverToken, setServerToken] = useState<string | null>(() => readServerAdminToken());
  const [serverStatus, setServerStatus] = useState<{
    available: boolean;
    passcodeConfigured: boolean;
    authenticated: boolean;
  }>({
    available: false,
    passcodeConfigured: false,
    authenticated: false,
  });
  const [serverPasscodeInput, setServerPasscodeInput] = useState('');
  const [serverBusy, setServerBusy] = useState(false);

  // Roles & Team management
  const [roleTargetUid, setRoleTargetUid] = useState('');
  const [roleValue, setRoleValue] = useState<UserRoleId>('moderator');
  const [roleCustomTitle, setRoleCustomTitle] = useState('');
  const [roleBadgeColor, setRoleBadgeColor] = useState<RoleBadgeColor>('emerald');
  const [roleBusy, setRoleBusy] = useState(false);
  const [operatorUidInput, setOperatorUidInput] = useState('');
  const [operatorLabelInput, setOperatorLabelInput] = useState('');
  const [operatorBusy, setOperatorBusy] = useState(false);

  // Proxy node creation form
  const [nodeLabel, setNodeLabel] = useState('');
  const [nodeKind, setNodeKind] = useState<CloudProxyNodeKind>('firebase-proxy');
  const [nodeUrl, setNodeUrl] = useState('');
  const [nodePriority, setNodePriority] = useState('1');
  const [nodeBusy, setNodeBusy] = useState(false);

  // Catalog & Vault state
  const [gameQuery, setGameQuery] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [rotateStatus, setRotateStatus] = useState<string | null>(null);
  const [confirmResetSite, setConfirmResetSite] = useState(false);

  const isStaticHost = isStaticGithubPagesHost();
  const currentHost =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (session && session.expiresAt <= now) {
        clearAdminSession();
        setSession(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session]);

  useEffect(() => {
    if (!session || isStaticHost) return;
    let cancelled = false;
    const headers: Record<string, string> = {};
    if (serverToken) headers.Authorization = `Bearer ${serverToken}`;
    fetch('/api/admin/status', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok) return;
        setServerStatus({
          available: true,
          passcodeConfigured: Boolean(data.serverPasscodeConfigured),
          authenticated: Boolean(data.authenticated),
        });
        if (!data.authenticated && serverToken) {
          clearServerAdminToken();
          setServerToken(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerStatus({
            available: false,
            passcodeConfigured: false,
            authenticated: false,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session, isStaticHost, serverToken]);

  const setNotice = (msg: string, tone: 'info' | 'ok' | 'error' = 'info') => {
    setCloudNotice(msg);
    setCloudNoticeTone(tone);
  };

  const remainingLockoutSec = getRemainingLockoutSeconds(lockout, nowMs);
  const remainingSessionSec = session
    ? Math.max(0, Math.ceil((session.expiresAt - nowMs) / 1000))
    : 0;

  const formatDuration = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
  };

  const handleInitializeVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcode.trim().length < 8) {
      setAuthError('Use at least 8 characters for the vault passcode.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setSubmittingAuth(true);
    try {
      const nextVault = await createAdminVaultRecord(passcode);
      saveStoredVault(nextVault);
      saveLockoutState({ failedAttempts: 0, lockedUntil: 0 });
      setVault(nextVault);
      setLockout({ failedAttempts: 0, lockedUntil: 0 });
      setSession(createAdminSession());
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to initialize vault.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vault) return;
    if (remainingLockoutSec > 0) {
      setAuthError(`Locked out for ${formatDuration(remainingLockoutSec)}.`);
      return;
    }

    setAuthError('');
    setSubmittingAuth(true);
    try {
      const valid = await verifyPasscodeAgainstVault(passcode, vault);
      if (!valid) {
        const nextLockout = computeNextLockoutState(lockout, Date.now());
        saveLockoutState(nextLockout);
        setLockout(nextLockout);
        const waitSec = getRemainingLockoutSeconds(nextLockout, Date.now());
        setAuthError(
          waitSec > 0
            ? `Invalid passcode. Cooldown active for ${formatDuration(waitSec)}.`
            : `Invalid passcode (${nextLockout.failedAttempts} failed attempt${
                nextLockout.failedAttempts === 1 ? '' : 's'
              }).`,
        );
        setPasscode('');
        return;
      }

      const resetLockout = { failedAttempts: 0, lockedUntil: 0 };
      saveLockoutState(resetLockout);
      setLockout(resetLockout);
      setSession(createAdminSession());
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLockNow = () => {
    clearAdminSession();
    setSession(null);
    setPasscode('');
    setAuthError('');
  };

  const handleRotatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotateStatus(null);
    if (newPasscode.trim().length < 8) {
      setRotateStatus('New passcode must be at least 8 characters.');
      return;
    }
    try {
      const updatedVault = await createAdminVaultRecord(newPasscode);
      saveStoredVault(updatedVault);
      setVault(updatedVault);
      setNewPasscode('');
      setRotateStatus('Vault passcode updated (PBKDF2-SHA256).');
    } catch (err) {
      setRotateStatus(err instanceof Error ? err.message : 'Failed to update passcode.');
    }
  };

  const handleGooglePopup = async () => {
    setAuthActionBusy(true);
    setNotice('Opening Google Admin sign-in...', 'info');
    try {
      await onSignInGoogle();
      setNotice('Google account connected.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Google sign-in failed.', 'error');
    } finally {
      setAuthActionBusy(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setAuthActionBusy(true);
    try {
      await onSignInGoogleRedirect();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Redirect sign-in failed.', 'error');
      setAuthActionBusy(false);
    }
  };

  const handleServerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverPasscodeInput.trim()) return;
    setServerBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: serverPasscodeInput.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.token) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      saveServerAdminToken(data.token);
      setServerToken(data.token);
      setServerStatus((prev) => ({ ...prev, authenticated: true }));
      setServerPasscodeInput('');
      setNotice('Unlocked Express Server Operator session. You can push global changes below.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Server operator login failed.', 'error');
    } finally {
      setServerBusy(false);
    }
  };

  const handlePublishServer = async () => {
    if (!serverToken) return;
    setServerBusy(true);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverToken}`,
        },
        body: JSON.stringify({ config }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (res.status === 401) {
          clearServerAdminToken();
          setServerToken(null);
          setServerStatus((prev) => ({ ...prev, authenticated: false }));
        }
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      if (data.config && onConfigSyncedFromServer) {
        onConfigSyncedFromServer(data.config);
      }
      setNotice('Pushed global policy & settings to Express Server.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Server push failed.', 'error');
    } finally {
      setServerBusy(false);
    }
  };

  const handlePublishCloud = async () => {
    setPublishingCloud(true);
    try {
      await onPublishToCloud(config);
      if (serverToken && serverStatus.authenticated) {
        await fetch('/api/admin/config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverToken}`,
          },
          body: JSON.stringify({ config }),
        }).catch(() => null);
      }
      setNotice('Published global policy, slowmode & protection settings to Firebase Firestore.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to publish to cloud.', 'error');
    } finally {
      setPublishingCloud(false);
    }
  };

  const handleAssignUserRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = roleTargetUid.trim();
    if (!uid) {
      setNotice('Pick a user or paste their Firebase UID first.', 'error');
      return;
    }
    setRoleBusy(true);
    try {
      let pushedSomewhere = false;
      if (isCloudAdmin) {
        await onSetUserRole({
          uid,
          role: roleValue,
          customTitle: roleCustomTitle.trim(),
          badgeColor: roleBadgeColor,
        });
        pushedSomewhere = true;
      }
      if (serverToken && serverStatus.authenticated) {
        const res = await fetch(`/api/admin/roles/${encodeURIComponent(uid)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverToken}`,
          },
          body: JSON.stringify({
            role: roleValue,
            customTitle: roleCustomTitle.trim(),
            badgeColor: roleBadgeColor,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          pushedSomewhere = true;
          if (onServerRolesUpdated) {
            onServerRolesUpdated({ ...userRoles, [uid]: data.role });
          }
        }
      }
      if (!pushedSomewhere) {
        throw new Error('Connect Google Admin or unlock Server Operator Passcode to assign roles.');
      }
      setNotice(`Assigned "${USER_ROLE_META[roleValue].label}" role to ${uid}.`, 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to assign role.', 'error');
    } finally {
      setRoleBusy(false);
    }
  };

  const handleRevokeUserRole = async (uid: string) => {
    setRoleBusy(true);
    try {
      if (isCloudAdmin) {
        await onRemoveUserRole(uid);
      }
      if (serverToken && serverStatus.authenticated) {
        await fetch(`/api/admin/roles/${encodeURIComponent(uid)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${serverToken}` },
        }).catch(() => null);
        if (onServerRolesUpdated) {
          const next = { ...userRoles };
          delete next[uid];
          onServerRolesUpdated(next);
        }
      }
      setNotice(`Removed role for ${uid}.`, 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to remove role.', 'error');
    } finally {
      setRoleBusy(false);
    }
  };

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorUidInput.trim()) return;
    setOperatorBusy(true);
    try {
      await onAddAdminOperator({
        uid: operatorUidInput.trim(),
        label: operatorLabelInput.trim() || 'Operator',
      });
      setOperatorUidInput('');
      setOperatorLabelInput('');
      setNotice('Added Cloud Admin operator to /admins.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to add Cloud Admin.', 'error');
    } finally {
      setOperatorBusy(false);
    }
  };

  const handleAddProxyNode = async (e: React.FormEvent) => {
    e.preventDefault();
    setNodeBusy(true);
    try {
      await onCreateProxyNode({
        label: nodeLabel,
        kind: nodeKind,
        url: nodeUrl,
        priority: Number(nodePriority) || 10,
      });
      setNodeLabel('');
      setNodeUrl('');
      setNodePriority('1');
      setNotice('Added cloud proxy node to Firestore.', 'ok');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add proxy node.', 'error');
    } finally {
      setNodeBusy(false);
    }
  };

  const directoryByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of directoryUsers) {
      map.set(u.uid, u.handle);
    }
    for (const m of chatMessages) {
      if (m.authorUid && m.handle && !map.has(m.authorUid)) {
        map.set(m.authorUid, m.handle);
      }
    }
    return map;
  }, [directoryUsers, chatMessages]);

  const filteredGames = useMemo(() => {
    const q = gameQuery.trim().toLowerCase();
    const list = q
      ? games.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            g.category.toLowerCase().includes(q),
        )
      : games.filter(
          (g) =>
            config.pinnedGameIds.includes(g.id) ||
            config.disabledGameIds.includes(g.id),
        );

    const fallbackList = list.length > 0 ? list : games.slice(0, 12);
    return fallbackList.slice(0, 20);
  }, [games, gameQuery, config.pinnedGameIds, config.disabledGameIds]);

  const togglePinnedGame = (id: string) => {
    const exists = config.pinnedGameIds.includes(id);
    const nextPinned = exists
      ? config.pinnedGameIds.filter((x) => x !== id)
      : [id, ...config.pinnedGameIds];
    onUpdateConfig({ ...config, pinnedGameIds: nextPinned });
  };

  const toggleDisabledGame = (id: string) => {
    const exists = config.disabledGameIds.includes(id);
    const nextDisabled = exists
      ? config.disabledGameIds.filter((x) => x !== id)
      : [...config.disabledGameIds, id];
    onUpdateConfig({ ...config, disabledGameIds: nextDisabled });
  };

  const toggleFeature = (
    key: Exclude<keyof AdminSiteConfig['features'], 'chatSlowmodeSeconds'>,
  ) => {
    onUpdateConfig({
      ...config,
      features: {
        ...config.features,
        [key]: !config.features[key],
      },
    });
  };

  const configured = isFirebaseConfigured();
  const isChatAccount = Boolean(
    firebaseUser?.email?.toLowerCase().endsWith('@users.luxunblocker.app'),
  );
  const rolesEntries = Object.values(userRoles).sort(
    (a, b) => b.updatedAtMs - a.updatedAtMs,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Operator Admin Console"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto"
    >
      {!session ? (
        <form
          onSubmit={vault ? handleUnlockVault : handleInitializeVault}
          className="lux-card w-full max-w-[430px] rounded-2xl p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-black/50 border border-white/[0.08] flex items-center justify-center">
                <Shield className="w-4 h-4 lux-accent-text" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F6]">
                  {vault ? 'Unlock Operator Vault' : 'Initialize Operator Vault'}
                </h2>
                <p className="text-[11px] font-mono-tabular text-[#A1A1AA]">
                  PBKDF2-SHA256 · 150k rounds
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin modal"
              className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {!vault && (
            <p className="text-xs text-[#C4C4CC] leading-relaxed">
              No operator passcode is stored yet on this browser. Set an 8+ character passcode to open the Operator Console.
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-passcode-input" className="text-xs font-medium text-[#D4D4DC]">
              {vault ? 'Operator Passcode' : 'New Passcode (min 8 chars)'}
            </label>
            <input
              id="admin-passcode-input"
              type="password"
              autoFocus
              disabled={remainingLockoutSec > 0 || submittingAuth}
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                setAuthError('');
              }}
              placeholder="Enter passcode..."
              className="rounded-xl px-3.5 py-2.5 bg-black/50 border border-white/[0.1] text-sm font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/30 disabled:opacity-50"
            />
          </div>

          {!vault && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-passcode-confirm" className="text-xs font-medium text-[#D4D4DC]">
                Confirm Passcode
              </label>
              <input
                id="admin-passcode-confirm"
                type="password"
                disabled={submittingAuth}
                value={confirmPasscode}
                onChange={(e) => {
                  setConfirmPasscode(e.target.value);
                  setAuthError('');
                }}
                placeholder="Confirm passcode..."
                className="rounded-xl px-3.5 py-2.5 bg-black/50 border border-white/[0.1] text-sm font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/30"
              />
            </div>
          )}

          {remainingLockoutSec > 0 && (
            <div className="rounded-xl px-3 py-2 bg-red-950/35 border border-red-500/30 text-xs font-mono-tabular text-red-200 flex items-center justify-between">
              <span>Cooldown active</span>
              <span>{formatDuration(remainingLockoutSec)}</span>
            </div>
          )}

          {authError && (
            <p role="alert" className="text-xs text-red-400">
              {authError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="lux-btn-ghost rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={remainingLockoutSec > 0 || submittingAuth}
              className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {submittingAuth
                  ? 'Deriving key...'
                  : vault
                    ? 'Unlock Vault'
                    : 'Create & Unlock'}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <div className="lux-card w-full max-w-[900px] max-h-[92vh] rounded-2xl flex flex-col overflow-hidden">
          {/* Console Header */}
          <div className="px-5 py-3.5 border-b border-white/[0.08] bg-black/45 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 lux-accent-text" />
              <h2 className="text-sm font-semibold text-[#F4F4F6]">
                Operator Command Console
              </h2>
              <span className="font-mono-tabular text-[11px] text-[#A1A1AA]">
                Auto-locks {formatDuration(remainingSessionSec)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLockNow}
                className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Vault</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close console"
                className="lux-btn-ghost w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Firebase Cloud Sync Bar — Always allows switching from Chat Account to Google Admin */}
          <div className="px-5 py-3 border-b border-white/[0.07] bg-black/30 flex flex-col gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs min-w-0">
                <Cloud className="w-4 h-4 lux-accent-text shrink-0" />
                <span className="text-[#D4D4DC] truncate">
                  {!configured
                    ? 'Firebase not configured (server/local mode)'
                    : isCloudAdmin
                      ? `Cloud Operator Verified: ${firebaseUser?.email}`
                      : firebaseUser
                        ? isChatAccount
                          ? `Signed into Chat as @${firebaseUser.displayName || 'member'} — switch to Google Admin to push`
                          : `Signed in (${firebaseUser.email}) — missing operator permission`
                        : cloudStatus.connected
                          ? 'Firebase live — connect Google Admin to push globally across all mirrors'
                          : 'Connect Google Admin or Server Operator to push globally'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isCloudAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={!configured || authActionBusy}
                      onClick={() => void handleGooglePopup()}
                      className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>
                        {firebaseUser ? 'Switch to Google Admin' : 'Connect Google Admin'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!configured || authActionBusy}
                      onClick={() => void handleGoogleRedirect()}
                      title="Use full-page Google redirect sign-in if popups are blocked"
                      className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Redirect Login</span>
                    </button>
                  </>
                )}

                {firebaseUser && (
                  <button
                    type="button"
                    disabled={authActionBusy}
                    onClick={() => void onSignOutFirebase()}
                    title="Sign out of current Firebase session"
                    className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sign Out</span>
                  </button>
                )}

                {isCloudAdmin && (
                  <button
                    type="button"
                    disabled={publishingCloud}
                    onClick={handlePublishCloud}
                    className="lux-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>{publishingCloud ? 'Publishing...' : 'Publish to All Sites'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Express Server Operator Sync (Self-hosted global push even without Google OAuth domain) */}
            {!isStaticHost && serverStatus.available && (
              <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2 text-[#B4B4BE]">
                  <Server className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>
                    {serverStatus.authenticated
                      ? 'Express Server Operator Session Active'
                      : serverStatus.passcodeConfigured
                        ? 'Self-Hosted Server Push (uses ADMIN_PASSCODE env var)'
                        : 'Set ADMIN_PASSCODE in server environment to push via Express without Google OAuth'}
                  </span>
                </div>

                {serverStatus.passcodeConfigured &&
                  (!serverStatus.authenticated ? (
                    <form onSubmit={handleServerLogin} className="flex items-center gap-1.5">
                      <input
                        type="password"
                        value={serverPasscodeInput}
                        onChange={(e) => setServerPasscodeInput(e.target.value)}
                        placeholder="Server ADMIN_PASSCODE..."
                        className="w-44 rounded-lg px-2.5 py-1 bg-black/50 border border-white/[0.1] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98]"
                      />
                      <button
                        type="submit"
                        disabled={serverBusy || !serverPasscodeInput.trim()}
                        className="lux-btn-ghost rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Unlock Server
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      disabled={serverBusy}
                      onClick={() => void handlePublishServer()}
                      className="lux-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Server className="w-3 h-3" />
                      <span>{serverBusy ? 'Pushing...' : 'Push to Server'}</span>
                    </button>
                  ))}
              </div>
            )}

            {!isCloudAdmin && configured && (
              <p className="text-[11px] text-[#A1A1AA] leading-snug">
                Mirror host detected: <span className="font-mono-tabular text-[#E4E4EA]">{currentHost}</span>. Ensure this domain is listed under{' '}
                <span className="text-[#E4E4EA]">Firebase Console → Authentication → Settings → Authorized domains</span>.
              </p>
            )}
          </div>

          {cloudNotice && (
            <div
              className={`px-5 py-2 border-b border-white/[0.06] text-xs ${
                cloudNoticeTone === 'error'
                  ? 'bg-red-950/40 text-red-200'
                  : cloudNoticeTone === 'ok'
                    ? 'bg-emerald-950/35 text-emerald-200'
                    : 'bg-black/35 text-[#D4D4DC]'
              }`}
            >
              {cloudNotice}
            </div>
          )}

          {/* Console Section Tabs */}
          <div className="px-5 pt-3 border-b border-white/[0.07] bg-black/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: 'policy', label: 'Site Policy', icon: Sliders },
                { id: 'team', label: `Roles & Team (${rolesEntries.length})`, icon: Award },
                { id: 'proxies', label: `Cloud Proxies (${cloudNodes.length})`, icon: Server },
                { id: 'catalog', label: 'Catalog Control', icon: Pin },
                { id: 'chat', label: `Chat Mod (${chatMessages.length})`, icon: MessageSquare },
                { id: 'vault', label: 'Vault & Reset', icon: KeyRound },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-t-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#F4F4F6] border-[var(--lux-accent)] bg-white/[0.04]'
                      : 'text-[#A1A1AA] border-transparent hover:text-[#F4F4F6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Body */}
          <div className="p-5 overflow-y-auto flex flex-col gap-5">
            {activeTab === 'policy' && (
              <>
                {/* 1. Site Lockdown / Maintenance Mode */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#D4D4DC]" />
                      <div>
                        <h3 className="text-xs font-semibold text-[#F4F4F6]">
                          Site Lockdown / Maintenance Mode
                        </h3>
                        <p className="text-[11px] text-[#A1A1AA]">
                          Replaces the portal with a full-screen lock screen across visitors when published.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Toggle site lockdown"
                      aria-checked={config.lockdownEnabled}
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          lockdownEnabled: !config.lockdownEnabled,
                        })
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        config.lockdownEnabled
                          ? 'bg-red-500/90 text-white'
                          : 'lux-btn-ghost text-[#D4D4DC]'
                      }`}
                    >
                      {config.lockdownEnabled ? 'Lockdown Active' : 'Enable Lockdown'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      aria-label="Lockdown title"
                      value={config.lockdownTitle}
                      onChange={(e) =>
                        onUpdateConfig({ ...config, lockdownTitle: e.target.value })
                      }
                      placeholder="Maintenance Title"
                      className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] focus:outline-none focus:border-white/25"
                    />
                    <input
                      type="text"
                      aria-label="Lockdown message"
                      value={config.lockdownMessage}
                      onChange={(e) =>
                        onUpdateConfig({ ...config, lockdownMessage: e.target.value })
                      }
                      placeholder="Lockdown explanation message..."
                      className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] focus:outline-none focus:border-white/25"
                    />
                  </div>
                </div>

                {/* 2. Global Announcement Broadcast */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#D4D4DC]" />
                      <div>
                        <h3 className="text-xs font-semibold text-[#F4F4F6]">
                          Global Announcement Broadcast
                        </h3>
                        <p className="text-[11px] text-[#A1A1AA]">
                          Broadcast a live banner across all sites &amp; mirrors. Pin to keep it visible.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {config.announcement.text && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateConfig({
                              ...config,
                              announcement: {
                                ...config.announcement,
                                enabled: false,
                                text: '',
                                pinned: false,
                              },
                            })
                          }
                          className="lux-btn-ghost rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-label="Toggle global announcement"
                        aria-checked={config.announcement.enabled}
                        onClick={() =>
                          onUpdateConfig({
                            ...config,
                            announcement: {
                              ...config.announcement,
                              enabled: !config.announcement.enabled,
                            },
                          })
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          config.announcement.enabled
                            ? 'lux-btn-primary'
                            : 'lux-btn-ghost text-[#D4D4DC]'
                        }`}
                      >
                        {config.announcement.enabled ? 'Live' : 'Off'}
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label="Global announcement message"
                    value={config.announcement.text}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        announcement: {
                          ...config.announcement,
                          text: e.target.value,
                        },
                      })
                    }
                    placeholder="Enter announcement text to broadcast..."
                    className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/25"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      {TONE_OPTIONS.map((opt) => {
                        const active = config.announcement.tone === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              onUpdateConfig({
                                ...config,
                                announcement: {
                                  ...config.announcement,
                                  tone: opt.value,
                                },
                              })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                              active ? 'lux-btn-primary font-semibold' : 'lux-btn-ghost text-[#C4C4CC]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({
                            ...config,
                            announcement: {
                              ...config.announcement,
                              pinned: !config.announcement.pinned,
                            },
                          })
                        }
                        className={`text-[11px] cursor-pointer ${
                          config.announcement.pinned ? 'lux-accent-text font-semibold' : 'text-[#C4C4CC]'
                        }`}
                      >
                        Pinned: {config.announcement.pinned ? 'Yes' : 'No'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({
                            ...config,
                            announcement: {
                              ...config.announcement,
                              dismissible: !config.announcement.dismissible,
                            },
                          })
                        }
                        className="text-[11px] text-[#C4C4CC] hover:text-[#F4F4F6] cursor-pointer"
                      >
                        Dismissible: {config.announcement.dismissible ? 'Yes' : 'Locked'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Chat Slowmode & Source Protection */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 lux-accent-text" />
                      <div>
                        <h3 className="text-xs font-semibold text-[#F4F4F6]">
                          Global Chat Slowmode Delay
                        </h3>
                        <p className="text-[11px] text-[#A1A1AA]">
                          Cooldown between messages in #general and DMs (Staff &amp; VIPs bypass).
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold lux-accent-text">
                      {config.features.chatSlowmodeSeconds === 0
                        ? 'No Delay'
                        : `${config.features.chatSlowmodeSeconds}s delay`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {SLOWMODE_PRESETS.map((preset) => {
                      const active = config.features.chatSlowmodeSeconds === preset.seconds;
                      return (
                        <button
                          key={preset.seconds}
                          type="button"
                          onClick={() =>
                            onUpdateConfig({
                              ...config,
                              features: {
                                ...config.features,
                                chatSlowmodeSeconds: preset.seconds,
                              },
                            })
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular cursor-pointer ${
                            active
                              ? 'lux-btn-primary font-semibold'
                              : 'lux-btn-ghost text-[#D4D4DC]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Full Site Feature & Security Toggles */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#D4D4DC]" />
                    <h3 className="text-xs font-semibold text-[#F4F4F6]">
                      Section, Privacy &amp; Source Shield Toggles
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {(
                      [
                        { key: 'protectSource', label: 'Hide Source / DevTools Shield' },
                        { key: 'appsEnabled', label: 'Apps Section' },
                        { key: 'gamesEnabled', label: 'Games Catalog' },
                        { key: 'chatEnabled', label: 'Chatroom Tab' },
                        { key: 'chatLocked', label: 'Lock Chatroom' },
                        { key: 'settingsEnabled', label: 'Settings Tab' },
                        { key: 'aboutBlankEnabled', label: 'about:blank Cloak' },
                        { key: 'disableAds', label: 'Disable Ads & Trackers' },
                      ] as const
                    ).map((item) => {
                      const enabled = config.features[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() => toggleFeature(item.key)}
                          className="rounded-lg px-3 py-2.5 bg-[#08090C] border border-white/[0.08] flex items-center justify-between gap-2 cursor-pointer hover:border-white/20 transition-colors"
                        >
                          <span className="text-xs text-[#F4F4F6] truncate inline-flex items-center gap-1.5">
                            {item.key === 'protectSource' && (
                              <EyeOff className="w-3.5 h-3.5 lux-accent-text shrink-0" />
                            )}
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span
                            className={`text-[11px] font-mono-tabular font-semibold ${
                              enabled ? 'lux-accent-text' : 'text-[#8E8E98]'
                            }`}
                          >
                            {enabled ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'team' && (
              <>
                {/* Assign Chat Roles */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 lux-accent-text" />
                      <div>
                        <h3 className="text-xs font-semibold text-[#F4F4F6]">
                          Assign Member Roles &amp; Custom Titles
                        </h3>
                        <p className="text-[11px] text-[#A1A1AA]">
                          Only admins can grant roles, slowmode bypasses, moderator delete privileges, or mute spammers.
                        </p>
                      </div>
                    </div>
                  </div>

                  {directoryUsers.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-medium text-[#C4C4CC]">
                        Quick Pick Active Member:
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {directoryUsers.slice(0, 24).map((u) => {
                          const existing = userRoles[u.uid];
                          const selected = roleTargetUid === u.uid;
                          return (
                            <button
                              key={u.uid}
                              type="button"
                              onClick={() => {
                                setRoleTargetUid(u.uid);
                                if (existing) {
                                  setRoleValue(existing.role);
                                  setRoleCustomTitle(existing.customTitle);
                                  setRoleBadgeColor(existing.badgeColor);
                                }
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                                selected
                                  ? 'lux-btn-primary font-semibold'
                                  : 'lux-btn-ghost text-[#D4D4DC]'
                              }`}
                            >
                              @{u.handle}
                              {existing ? ` (${USER_ROLE_META[existing.role].label})` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleAssignUserRole} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      aria-label="Target user Firebase UID"
                      value={roleTargetUid}
                      onChange={(e) => setRoleTargetUid(e.target.value)}
                      placeholder="User UID (pick above or paste UID)"
                      className="sm:col-span-4 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <select
                      aria-label="Role tier"
                      value={roleValue}
                      onChange={(e) => {
                        const r = e.target.value as UserRoleId;
                        setRoleValue(r);
                        setRoleBadgeColor(USER_ROLE_META[r].defaultColor);
                      }}
                      className="sm:col-span-3 rounded-lg px-2.5 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6]"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {USER_ROLE_META[r].label}
                          {USER_ROLE_META[r].canModerateChat
                            ? ' (Staff/Mod)'
                            : r === 'muted'
                              ? ' (Cannot chat)'
                              : ''}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label="Optional custom badge title"
                      maxLength={32}
                      value={roleCustomTitle}
                      onChange={(e) => setRoleCustomTitle(e.target.value)}
                      placeholder="Custom title (e.g. Founder)"
                      className="sm:col-span-3 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <button
                      type="submit"
                      disabled={roleBusy || (!isCloudAdmin && !serverStatus.authenticated)}
                      className="sm:col-span-2 lux-btn-primary rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-45"
                    >
                      {roleBusy ? 'Saving...' : 'Grant Role'}
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#A1A1AA] mr-1">Badge Color:</span>
                    {BADGE_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setRoleBadgeColor(color)}
                        className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium border cursor-pointer ${
                          ROLE_BADGE_STYLES[color]
                        } ${roleBadgeColor === color ? 'ring-1 ring-white/80' : 'opacity-65 hover:opacity-100'}`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>

                  {/* Assigned Roles Directory */}
                  <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto pr-1 pt-2 border-t border-white/[0.06]">
                    {rolesEntries.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] py-2">
                        No custom roles assigned yet. Select any active chat member above or paste their UID.
                      </p>
                    ) : (
                      rolesEntries.map((item) => {
                        const meta = USER_ROLE_META[item.role];
                        const handleLabel = directoryByUid.get(item.uid);
                        return (
                          <div
                            key={item.uid}
                            className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.07] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-medium text-[#F4F4F6]">
                                {handleLabel ? `@${handleLabel}` : item.uid}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border ${
                                  ROLE_BADGE_STYLES[item.badgeColor] || ROLE_BADGE_STYLES[meta.defaultColor]
                                }`}
                              >
                                {item.customTitle || meta.label}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#A1A1AA] truncate">
                                {item.uid}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={roleBusy || (!isCloudAdmin && !serverStatus.authenticated)}
                              onClick={() => void handleRevokeUserRole(item.uid)}
                              className="lux-btn-ghost rounded-md px-2 py-1 text-[11px] text-[#D4D4DC] hover:text-red-400 cursor-pointer disabled:opacity-45"
                            >
                              Revoke
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Cloud Admin Operators (/admins) */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 lux-accent-text" />
                      <div>
                        <h3 className="text-xs font-semibold text-[#F4F4F6]">
                          Cloud Admin Operators (/admins)
                        </h3>
                        <p className="text-[11px] text-[#A1A1AA]">
                          Grant full admin-console &amp; global-publish permissions to other verified Google accounts by UID.
                        </p>
                      </div>
                    </div>
                    {firebaseUser && (
                      <span className="font-mono-tabular text-[10.5px] text-[#A1A1AA]">
                        Your UID: {firebaseUser.uid}
                      </span>
                    )}
                  </div>

                  <form onSubmit={handleAddOperator} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={operatorUidInput}
                      onChange={(e) => setOperatorUidInput(e.target.value)}
                      placeholder="Google Admin Firebase UID..."
                      className="sm:col-span-6 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <input
                      type="text"
                      value={operatorLabelInput}
                      onChange={(e) => setOperatorLabelInput(e.target.value)}
                      placeholder="Operator label (e.g. Co-Owner)"
                      className="sm:col-span-4 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <button
                      type="submit"
                      disabled={operatorBusy || !isCloudAdmin}
                      className="sm:col-span-2 lux-btn-primary rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-45"
                    >
                      {operatorBusy ? 'Adding...' : 'Add Admin'}
                    </button>
                  </form>

                  <div className="flex flex-col gap-1.5 max-h-[150px] overflow-y-auto pr-1">
                    {adminOperators.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] py-1">
                        Only the bootstrapped owner email is active until additional operators are added.
                      </p>
                    ) : (
                      adminOperators.map((op) => (
                        <div
                          key={op.uid}
                          className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.07] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F4F4F6] truncate">
                              {op.label}
                            </p>
                            <p className="text-[10.5px] font-mono-tabular text-[#A1A1AA] truncate">
                              {op.uid}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!isCloudAdmin}
                            onClick={() => void onRemoveAdminOperator(op.uid)}
                            className="lux-btn-ghost w-7 h-7 rounded-md flex items-center justify-center cursor-pointer disabled:opacity-45 hover:text-red-400"
                            aria-label={`Remove admin ${op.label}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'proxies' && (
              <>
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#F4F4F6]">
                        Global Cloud Proxy Defaults
                      </h3>
                      <p className="text-[11px] text-[#A1A1AA]">
                        When published, visitors automatically route through these endpoints instead of local defaults.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config.cloudProxy.enabled}
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          cloudProxy: {
                            ...config.cloudProxy,
                            enabled: !config.cloudProxy.enabled,
                          },
                        })
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        config.cloudProxy.enabled
                          ? 'lux-btn-primary'
                          : 'lux-btn-ghost text-[#D4D4DC]'
                      }`}
                    >
                      {config.cloudProxy.enabled ? 'Cloud Defaults On' : 'Cloud Defaults Off'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <input
                      type="text"
                      aria-label="Global cloud CORS relay or Firebase Function URL"
                      value={config.cloudProxy.corsRelayUrl}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          cloudProxy: { ...config.cloudProxy, corsRelayUrl: e.target.value },
                        })
                      }
                      placeholder="Primary Cloud Relay / Firebase Function (https://...cloudfunctions.net/luxProxy?url={url})"
                      className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/25"
                    />
                    <input
                      type="text"
                      aria-label="Global cloud Wisp or Bare URL"
                      value={config.cloudProxy.wispUrl}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          cloudProxy: { ...config.cloudProxy, wispUrl: e.target.value },
                        })
                      }
                      placeholder="Global Wisp / Bare endpoint (wss://...)"
                      className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/25"
                    />
                    <input
                      type="text"
                      aria-label="Global cloud custom proxy URL"
                      value={config.cloudProxy.customProxyUrl}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          cloudProxy: { ...config.cloudProxy, customProxyUrl: e.target.value },
                        })
                      }
                      placeholder="Custom Interactive Proxy / Worker URL for Heavy Apps (https://...)"
                      className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/25"
                    />
                  </div>
                </div>

                {/* Firestore /proxyNodes Live Pool */}
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#F4F4F6]">
                      Firebase Proxy Node Pool
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#A1A1AA]">
                      {cloudNodes.filter((n) => n.enabled).length} active / {cloudNodes.length} total
                    </span>
                  </div>

                  <form onSubmit={handleAddProxyNode} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={nodeLabel}
                      onChange={(e) => setNodeLabel(e.target.value)}
                      placeholder="Label (e.g. Firebase US-Central)"
                      className="sm:col-span-3 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <select
                      aria-label="Proxy node kind"
                      value={nodeKind}
                      onChange={(e) => setNodeKind(e.target.value as CloudProxyNodeKind)}
                      className="sm:col-span-3 rounded-lg px-2.5 py-2 bg-[#08090C] border border-white/[0.08] text-xs text-[#F4F4F6]"
                    >
                      {NODE_KINDS.map((k) => (
                        <option key={k.value} value={k.value}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={nodeUrl}
                      onChange={(e) => setNodeUrl(e.target.value)}
                      placeholder="https://...cloudfunctions.net/luxProxy"
                      className="sm:col-span-4 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={nodePriority}
                      onChange={(e) => setNodePriority(e.target.value)}
                      aria-label="Priority"
                      className="sm:col-span-1 rounded-lg px-2 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6]"
                    />
                    <button
                      type="submit"
                      disabled={nodeBusy || !isCloudAdmin}
                      className="sm:col-span-1 lux-btn-primary rounded-lg px-2.5 py-2 text-xs font-semibold flex items-center justify-center cursor-pointer disabled:opacity-45"
                      title={isCloudAdmin ? 'Add node' : 'Connect Google Admin first'}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto pr-1">
                    {cloudNodes.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] py-2">
                        No cloud proxy nodes stored yet. Add an active proxy URL above to route traffic for visitors.
                      </p>
                    ) : (
                      cloudNodes.map((node) => (
                        <div
                          key={node.id}
                          className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.07] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F4F4F6] truncate">
                              {node.label}{' '}
                              <span className="font-mono-tabular text-[10px] text-[#A1A1AA]">
                                · {node.kind} · #{node.priority}
                              </span>
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[#A1A1AA] truncate">
                              {node.url}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={!isCloudAdmin}
                              onClick={() => void onToggleProxyNode(node)}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-45 ${
                                node.enabled ? 'lux-btn-primary font-semibold' : 'lux-btn-ghost text-[#D4D4DC]'
                              }`}
                            >
                              {node.enabled ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              disabled={!isCloudAdmin}
                              onClick={() => void onDeleteProxyNode(node.id)}
                              aria-label={`Delete proxy node ${node.label}`}
                              className="lux-btn-ghost w-7 h-7 rounded-md flex items-center justify-center cursor-pointer disabled:opacity-45"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'catalog' && (
              <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Pin className="w-4 h-4 text-[#D4D4DC]" />
                    <h3 className="text-xs font-semibold text-[#F4F4F6]">
                      Catalog Governance ({games.length.toLocaleString()} titles)
                    </h3>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#A1A1AA]">
                    {config.pinnedGameIds.length} pinned · {config.disabledGameIds.length} hidden
                  </span>
                </div>

                <div className="flex items-center gap-2 rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08]">
                  <Search className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <input
                    type="search"
                    aria-label="Search games to pin or disable"
                    value={gameQuery}
                    onChange={(e) => setGameQuery(e.target.value)}
                    placeholder="Search games or ports to pin or disable..."
                    className="w-full bg-transparent text-xs text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none"
                  />
                </div>

                <div className="max-h-[300px] overflow-y-auto flex flex-col gap-1.5 pr-1">
                  {filteredGames.map((g) => {
                    const isPinned = config.pinnedGameIds.includes(g.id);
                    const isDisabled = config.disabledGameIds.includes(g.id);
                    return (
                      <div
                        key={g.id}
                        className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.07] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F4F4F6] truncate">
                            {g.title}
                          </p>
                          <p className="text-[10px] text-[#A1A1AA] truncate">
                            {g.category}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => togglePinnedGame(g.id)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                              isPinned ? 'lux-btn-primary font-semibold' : 'lux-btn-ghost text-[#D4D4DC]'
                            }`}
                          >
                            {isPinned ? 'Pinned' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDisabledGame(g.id)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                              isDisabled
                                ? 'bg-red-500/85 text-white'
                                : 'lux-btn-ghost text-[#D4D4DC]'
                            }`}
                          >
                            {isDisabled ? 'Hidden' : 'Hide'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#F4F4F6]">
                      Live Chat Moderation &amp; Delay
                    </h3>
                    <p className="text-[11px] text-[#A1A1AA]">
                      Lock the room, set slowmode ({config.features.chatSlowmodeSeconds}s), delete posts, or mute users in Team.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleFeature('chatLocked')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        config.features.chatLocked
                          ? 'bg-red-500/90 text-white'
                          : 'lux-btn-ghost text-[#D4D4DC]'
                      }`}
                    >
                      {config.features.chatLocked ? 'Chat Locked' : 'Lock Chat'}
                    </button>
                    {chatMessages.length > 0 && (
                      <button
                        type="button"
                        disabled={!isCloudAdmin}
                        onClick={() =>
                          void onPurgeChatMessages(chatMessages.map((m) => m.id))
                        }
                        className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Purge {chatMessages.length}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-[280px] overflow-y-auto flex flex-col gap-1.5 pr-1">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-[#A1A1AA] py-4 text-center">
                      No chat messages loaded.
                    </p>
                  ) : (
                    chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.07] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F4F4F6] truncate">
                            {m.handle}{' '}
                            <span className="font-mono-tabular text-[10px] text-[#A1A1AA]">
                              · {m.role}
                            </span>
                          </p>
                          <p className="text-xs text-[#D4D4DC] truncate">{m.text}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {m.authorUid && (
                            <button
                              type="button"
                              onClick={() => {
                                setRoleTargetUid(m.authorUid);
                                setActiveTab('team');
                              }}
                              className="lux-btn-ghost rounded-md px-2 py-1 text-[10.5px] cursor-pointer"
                            >
                              Role
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!isCloudAdmin}
                            onClick={() => void onDeleteChatMessage(m.id)}
                            aria-label={`Remove message from ${m.handle}`}
                            className="lux-btn-ghost w-7 h-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'vault' && (
              <div className="flex flex-col gap-4">
                <div className="rounded-xl p-4 bg-black/45 border border-white/[0.08] flex flex-col gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#F4F4F6]">
                      How to Open This Admin Console Anywhere
                    </h3>
                    <p className="text-[11px] text-[#A1A1AA] mt-1 leading-relaxed">
                      Shortcuts: <span className="font-mono-tabular text-[#E4E4EA]">Alt + Shift + A</span> or{' '}
                      <span className="font-mono-tabular text-[#E4E4EA]">Ctrl/Cmd + Shift + \</span> · Search bar:{' '}
                      <span className="font-mono-tabular text-[#E4E4EA]">lux://admin</span> · Sidebar:{' '}
                      <span className="text-[#E4E4EA]">Tap Home 5 times</span>.
                    </p>
                  </div>

                  <form onSubmit={handleRotatePasscode} className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                    <input
                      type="password"
                      aria-label="New operator passcode"
                      value={newPasscode}
                      onChange={(e) => {
                        setNewPasscode(e.target.value);
                        setRotateStatus(null);
                      }}
                      placeholder="Rotate vault passcode (8+ chars)..."
                      className="flex-1 min-w-[180px] rounded-lg px-3 py-2 bg-[#08090C] border border-white/[0.08] text-xs font-mono-tabular text-[#F4F4F6] placeholder:text-[#8E8E98] focus:outline-none focus:border-white/25"
                    />
                    <button
                      type="submit"
                      className="lux-btn-ghost rounded-lg px-3 py-2 text-xs font-medium cursor-pointer"
                    >
                      Update Passcode
                    </button>
                  </form>

                  {rotateStatus && (
                    <p className="text-xs text-[#D4D4DC] flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{rotateStatus}</span>
                    </p>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmResetSite) {
                            setConfirmResetSite(true);
                            return;
                          }
                          onResetUserData();
                          setConfirmResetSite(false);
                        }}
                        className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {confirmResetSite ? 'Click Again to Wipe User Data' : 'Clear Site Data'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onUpdateConfig(DEFAULT_ADMIN_SITE_CONFIG)}
                        className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Site Policy</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        clearStoredVault();
                        setVault(null);
                        setSession(null);
                      }}
                      className="text-[11px] text-[#A1A1AA] hover:text-red-400 transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <Unlock className="w-3 h-3" />
                      <span>Reset Vault Key</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
