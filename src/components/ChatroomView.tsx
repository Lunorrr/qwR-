import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CornerUpLeft,
  Hash,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageSquare,
  PanelLeft,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ROLE_BADGE_STYLES, USER_ROLE_META } from '../utils/adminAuth';
import { extractChatDisplayName } from '../utils/chatAuthHelpers';
import {
  buildDmThreadId,
  type ChatMessageItem,
  type CloudSyncStatus,
  type DirectoryUserItem,
  type DmMessageItem,
  type DmThreadItem,
  type UserRoleItem,
} from '../utils/firebaseSync';
import { censorHandle, censorText, containsProfanity } from '../utils/profanityFilter';

export interface ChatUserIdentity {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  isServerAccount?: boolean;
}

interface ChatroomViewProps {
  messages: ChatMessageItem[];
  dmThreads?: DmThreadItem[];
  dmMessages?: DmMessageItem[];
  directoryUsers?: DirectoryUserItem[];
  userRoles?: Record<string, UserRoleItem>;
  slowmodeSeconds?: number;
  activeDmThreadId?: string | null;
  chatLocked: boolean;
  firebaseUser: ChatUserIdentity | null;
  isCloudAdmin: boolean;
  cloudStatus: CloudSyncStatus;
  serverConnected?: boolean;
  supabaseConnected?: boolean;
  supabaseOnlineCount?: number;
  onSignInUser: (username: string, password: string) => Promise<void>;
  onSignUpUser: (username: string, password: string) => Promise<void>;
  onSignInGoogle?: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSendMessage: (
    handle: string,
    text: string,
    replyTo?: { handle: string; text: string } | null,
  ) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onSelectDmThread?: (threadId: string | null) => void;
  onSendDmMessage?: (input: {
    myHandle: string;
    targetUid: string;
    targetHandle: string;
    text: string;
    replyTo?: { handle: string; text: string } | null;
  }) => Promise<string>;
  onDeleteDmMessage?: (threadId: string, messageId: string) => Promise<void>;
  onUpdateDisplayHandle?: (handle: string) => void;
}

type ActiveChannel =
  | { kind: 'general' }
  | { kind: 'dm'; uid: string; handle: string; threadId: string };

const HANDLE_STORAGE_KEY = 'lux_chat_handle_v1';
const QUICK_EMOJIS = ['🔥', '🎮', '🚀', '👀', '✅', '⚡'];

const AVATAR_SWATCHES = [
  'bg-sky-500/20 text-sky-200 border-sky-400/30',
  'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  'bg-amber-500/20 text-amber-200 border-amber-400/30',
  'bg-rose-500/20 text-rose-200 border-rose-400/30',
  'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
  'bg-cyan-500/20 text-cyan-200 border-cyan-400/30',
];

function avatarStyleForHandle(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_SWATCHES[Math.abs(hash) % AVATAR_SWATCHES.length];
}

function readSavedHandle(): string {
  try {
    return localStorage.getItem(HANDLE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function formatMessageTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function resolveBadgeForMessage(
  uid: string,
  msgRole: ChatMessageItem['role'],
  userRoles: Record<string, UserRoleItem>,
): { label: string; className: string } | null {
  const assigned = uid ? userRoles[uid] : undefined;
  if (assigned) {
    const meta = USER_ROLE_META[assigned.role];
    return {
      label: assigned.customTitle || meta.label,
      className: ROLE_BADGE_STYLES[assigned.badgeColor] || ROLE_BADGE_STYLES[meta.defaultColor],
    };
  }
  if (msgRole === 'operator') {
    return {
      label: 'Operator',
      className: ROLE_BADGE_STYLES.purple,
    };
  }
  if (msgRole && msgRole !== 'member' && msgRole in USER_ROLE_META) {
    const meta = USER_ROLE_META[msgRole as keyof typeof USER_ROLE_META];
    return {
      label: meta.label,
      className: ROLE_BADGE_STYLES[meta.defaultColor],
    };
  }
  return null;
}

export function ChatroomView({
  messages,
  dmThreads = [],
  dmMessages = [],
  directoryUsers = [],
  userRoles = {},
  slowmodeSeconds = 2,
  activeDmThreadId = null,
  chatLocked,
  firebaseUser,
  isCloudAdmin,
  cloudStatus,
  serverConnected = false,
  supabaseConnected = false,
  supabaseOnlineCount = 0,
  onSignInUser,
  onSignUpUser,
  onSignInGoogle,
  onSignOut,
  onSendMessage,
  onDeleteMessage,
  onSelectDmThread,
  onSendDmMessage,
  onDeleteDmMessage,
  onUpdateDisplayHandle,
}: ChatroomViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [handle, setHandle] = useState<string>(() => readSavedHandle());
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [replyTo, setReplyTo] = useState<{ handle: string; text: string } | null>(null);
  const [activeChannel, setActiveChannel] = useState<ActiveChannel>({ kind: 'general' });

  const feedEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLInputElement>(null);

  const accountName = firebaseUser ? extractChatDisplayName(firebaseUser) : '';
  const myAssignedRole = firebaseUser ? userRoles[firebaseUser.uid] : undefined;
  const myRoleMeta = myAssignedRole ? USER_ROLE_META[myAssignedRole.role] : null;
  const isMuted = myAssignedRole?.role === 'muted';
  const canModerate = Boolean(isCloudAdmin || myRoleMeta?.canModerateChat);
  const bypassesSlowmode = Boolean(isCloudAdmin || myRoleMeta?.bypassesSlowmode);
  const effectiveCooldownMs = bypassesSlowmode
    ? 0
    : Math.max(0, Math.min(60, Math.round(slowmodeSeconds))) * 1000;

  const activeParticipantsCount = useMemo(() => {
    const names = new Set<string>();
    for (const m of messages) {
      if (m.handle) names.add(m.handle.toLowerCase());
    }
    return names.size;
  }, [messages]);

  // Merge userDirectory with active #general speakers so any speaker can be messaged directly
  const peopleList = useMemo(() => {
    const map = new Map<string, { uid: string; handle: string; lastSeen: number }>();
    for (const u of directoryUsers) {
      if (!u.uid || (firebaseUser && u.uid === firebaseUser.uid)) continue;
      map.set(u.uid, {
        uid: u.uid,
        handle: censorHandle(u.handle),
        lastSeen: u.updatedAtMs,
      });
    }
    for (const m of messages) {
      if (!m.authorUid || (firebaseUser && m.authorUid === firebaseUser.uid)) continue;
      const prev = map.get(m.authorUid);
      if (!prev || m.createdAtMs > prev.lastSeen) {
        map.set(m.authorUid, {
          uid: m.authorUid,
          handle: censorHandle(m.handle),
          lastSeen: m.createdAtMs,
        });
      }
    }
    const q = peopleQuery.trim().toLowerCase();
    const list = Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen);
    return q ? list.filter((p) => p.handle.toLowerCase().includes(q)) : list;
  }, [directoryUsers, messages, firebaseUser, peopleQuery]);

  useEffect(() => {
    if (firebaseUser && accountName && !handle) {
      const clean = censorHandle(accountName);
      setHandle(clean);
      try {
        localStorage.setItem(HANDLE_STORAGE_KEY, clean);
      } catch {
        // ignore
      }
    }
  }, [firebaseUser, accountName, handle]);

  useEffect(() => {
    if (!firebaseUser && activeChannel.kind === 'dm') {
      setActiveChannel({ kind: 'general' });
      onSelectDmThread?.(null);
    }
  }, [firebaseUser, activeChannel.kind, onSelectDmThread]);

  const displayedCount =
    activeChannel.kind === 'general' ? messages.length : dmMessages.length;

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [displayedCount, activeChannel.kind, activeDmThreadId]);

  useEffect(() => {
    if (!lastSentAt || effectiveCooldownMs <= 0) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current - lastSentAt >= effectiveCooldownMs) {
        window.clearInterval(id);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [lastSentAt, effectiveCooldownMs]);

  const cooldownRemainingMs =
    effectiveCooldownMs > 0
      ? Math.max(0, effectiveCooldownMs - (nowMs - lastSentAt))
      : 0;

  const handleSaveHandle = (next: string) => {
    const trimmed = next.slice(0, 24);
    setHandle(trimmed);
    setErrorMsg(null);
    try {
      localStorage.setItem(HANDLE_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
    if (trimmed.trim() && firebaseUser) {
      onUpdateDisplayHandle?.(censorHandle(trimmed));
    }
  };

  const openGeneralRoom = () => {
    setActiveChannel({ kind: 'general' });
    setErrorMsg(null);
    setMobileRailOpen(false);
    onSelectDmThread?.(null);
  };

  const openDirectMessage = (targetUid: string, targetHandle: string) => {
    setErrorMsg(null);
    if (!firebaseUser) {
      setErrorMsg('Log in or sign up below to open Direct Messages.');
      return;
    }
    if (!targetUid || targetUid === firebaseUser.uid) {
      return;
    }
    const threadId = buildDmThreadId(firebaseUser.uid, targetUid);
    setActiveChannel({
      kind: 'dm',
      uid: targetUid,
      handle: censorHandle(targetHandle),
      threadId,
    });
    setReplyTo(null);
    setMobileRailOpen(false);
    onSelectDmThread?.(threadId);
    window.setTimeout(() => composerRef.current?.focus(), 40);
  };

  const handleGoogleSignIn = async () => {
    if (!onSignInGoogle) return;
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      if (authMode === 'signup') {
        await onSignUpUser(username, password);
      } else {
        await onSignInUser(username, password);
      }
      const cleanName = censorHandle(username.trim().slice(0, 24));
      if (cleanName) {
        handleSaveHandle(cleanName);
      }
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isMuted) {
      setErrorMsg('Your account is muted by an administrator.');
      return;
    }
    if (activeChannel.kind === 'general' && chatLocked && !canModerate) {
      setErrorMsg('Chatroom is currently locked by an operator.');
      return;
    }
    if (!firebaseUser) {
      setErrorMsg('Log in or create an account below to send messages.');
      return;
    }
    const cleanHandle = censorHandle(handle.trim() || accountName);
    const cleanDraft = censorText(draft.trim().slice(0, 400));

    if (!cleanHandle) {
      setErrorMsg('Enter a nickname before sending a message.');
      return;
    }
    if (!cleanDraft) {
      setErrorMsg('Message cannot be empty.');
      return;
    }
    if (cooldownRemainingMs > 0) {
      setErrorMsg(`Slowmode active: wait ${(cooldownRemainingMs / 1000).toFixed(1)}s.`);
      return;
    }

    setSending(true);
    try {
      if (activeChannel.kind === 'dm') {
        if (!onSendDmMessage) {
          throw new Error('Direct messages are unavailable right now.');
        }
        const resolvedThreadId = await onSendDmMessage({
          myHandle: cleanHandle,
          targetUid: activeChannel.uid,
          targetHandle: activeChannel.handle,
          text: cleanDraft,
          replyTo,
        });
        onSelectDmThread?.(resolvedThreadId);
      } else {
        await onSendMessage(cleanHandle, cleanDraft, replyTo);
      }
      setDraft('');
      setReplyTo(null);
      setLastSentAt(Date.now());
      setNowMs(Date.now());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleReplyMention = (senderHandle: string, bodyText: string) => {
    setReplyTo({
      handle: censorHandle(senderHandle),
      text: censorText(bodyText).slice(0, 120),
    });
    composerRef.current?.focus();
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(censorText(text));
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId((cur) => (cur === msgId ? null : cur)), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const statusText = chatLocked
    ? 'Chat Locked'
    : cloudStatus.connected && supabaseConnected
      ? `Firebase + Supabase Realtime · ${Math.max(1, supabaseOnlineCount)} online`
      : supabaseConnected
        ? `Supabase Realtime · ${Math.max(1, supabaseOnlineCount)} online`
        : cloudStatus.connected
          ? 'Firebase Live'
          : serverConnected
            ? 'Server Live · Ready'
            : 'Connecting...';

  const draftHasFilteredTerms = containsProfanity(draft);

  return (
    <section
      aria-label="Lux Live Chatroom & Direct Messages"
      className="lux-enter flex-1 w-full max-w-[1160px] mx-auto px-4 md:px-8 py-6 flex flex-col gap-4"
    >
      {/* Header & Account Status */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--lux-text)]">
              Chat &amp; DMs
            </h2>
            <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
              · {statusText}
              {effectiveCooldownMs > 0
                ? ` · ${Math.round(effectiveCooldownMs / 1000)}s slowmode`
                : ''}
            </span>
          </div>
          <p className="text-xs text-[var(--lux-muted)] mt-1">
            Live community room, role badges &amp; private 1-on-1 DMs with automatic filtering.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileRailOpen((v) => !v)}
            className="md:hidden lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <PanelLeft className="w-3.5 h-3.5" />
            <span>Channels &amp; DMs</span>
          </button>

          {firebaseUser && (
            <>
              <span className="text-xs text-[#D4D4DC] font-mono-tabular">
                @{censorHandle(accountName)}
              </span>
              {myAssignedRole && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                    ROLE_BADGE_STYLES[myAssignedRole.badgeColor] ||
                    ROLE_BADGE_STYLES[USER_ROLE_META[myAssignedRole.role].defaultColor]
                  }`}
                >
                  {myAssignedRole.customTitle || USER_ROLE_META[myAssignedRole.role].label}
                </span>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Split-Pane Frosted Chat Frame */}
      <div className="lux-card rounded-2xl flex flex-1 min-h-[560px] max-h-[75vh] overflow-hidden relative">
        {/* Left Sidebar: Channels, DM Inbox, People Directory */}
        <aside
          aria-label="Channels and Direct Messages"
          className={`${
            mobileRailOpen
              ? 'flex absolute inset-y-0 left-0 z-20 w-72 bg-[var(--lux-glass-bg-strong)] backdrop-blur-2xl shadow-2xl'
              : 'hidden'
          } md:flex md:static md:w-64 shrink-0 flex-col border-r border-[var(--lux-border)] bg-[var(--lux-accent-soft)]/25`}
        >
          <div className="px-3.5 py-3 border-b border-[var(--lux-border)] flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lux-muted)]">
              Channels
            </span>
            {mobileRailOpen && (
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setMobileRailOpen(false)}
                className="md:hidden w-6 h-6 rounded flex items-center justify-center text-[var(--lux-muted)] hover:text-[var(--lux-text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="p-2 flex flex-col gap-1">
            <button
              type="button"
              onClick={openGeneralRoom}
              className={`w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                activeChannel.kind === 'general'
                  ? 'bg-[var(--lux-accent)] text-[var(--lux-accent-fg)] font-semibold'
                  : 'text-[var(--lux-text)] hover:bg-[var(--lux-accent-soft)]'
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Hash className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">general</span>
              </span>
              <span
                className={`font-mono-tabular text-[10.5px] ${
                  activeChannel.kind === 'general' ? 'opacity-85' : 'text-[var(--lux-muted)]'
                }`}
              >
                {messages.length}
              </span>
            </button>
          </div>

          {/* Direct Messages Section */}
          <div className="px-3.5 pt-3 pb-1.5 flex items-center justify-between border-t border-[var(--lux-border)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lux-muted)]">
              Direct Messages
            </span>
            <span className="font-mono-tabular text-[10.5px] text-[var(--lux-muted)]">
              {dmThreads.length}
            </span>
          </div>

          <div className="px-2 pb-2 flex flex-col gap-1 max-h-[168px] overflow-y-auto">
            {!firebaseUser ? (
              <p className="px-2.5 py-2 text-[11px] text-[var(--lux-muted)] leading-snug">
                Sign in below to view and send 1-on-1 DMs.
              </p>
            ) : dmThreads.length === 0 ? (
              <p className="px-2.5 py-2 text-[11px] text-[var(--lux-muted)] leading-snug">
                No DM conversations yet. Pick someone below or click DM on a message.
              </p>
            ) : (
              dmThreads.map((th) => {
                const iAmA = th.uidA === firebaseUser.uid;
                const peerUid = iAmA ? th.uidB : th.uidA;
                const peerHandle = censorHandle(iAmA ? th.handleB : th.handleA);
                const selected =
                  activeChannel.kind === 'dm' && activeChannel.threadId === th.id;
                const hasUnreadFromPeer = Boolean(
                  !selected &&
                    th.lastSenderUid &&
                    th.lastSenderUid !== firebaseUser.uid,
                );

                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => openDirectMessage(peerUid, peerHandle)}
                    className={`w-full rounded-xl px-2.5 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--lux-accent-soft)] border border-[var(--lux-border-strong)]'
                        : 'hover:bg-[var(--lux-accent-soft)]/60 border border-transparent'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[10px] font-semibold shrink-0 ${avatarStyleForHandle(
                        peerHandle,
                      )}`}
                    >
                      {peerHandle.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-[var(--lux-text)] truncate">
                          @{peerHandle}
                        </span>
                        {hasUnreadFromPeer && (
                          <span
                            aria-label="New message"
                            className="w-2 h-2 rounded-full bg-[var(--lux-accent)] shrink-0"
                          />
                        )}
                      </div>
                      <span className="block text-[10.5px] text-[var(--lux-muted)] truncate">
                        {censorText(th.lastMessageText)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Member Directory for Starting New DMs */}
          <div className="px-3.5 pt-3 pb-2 border-t border-[var(--lux-border)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--lux-muted)]">
                <Users className="w-3 h-3" />
                <span>People</span>
              </span>
              <span className="font-mono-tabular text-[10.5px] text-[var(--lux-muted)]">
                {peopleList.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 lux-input-field">
              <Search className="w-3 h-3 text-[var(--lux-muted)] shrink-0" />
              <input
                type="search"
                aria-label="Search members to message"
                value={peopleQuery}
                onChange={(e) => setPeopleQuery(e.target.value)}
                placeholder="Find handle..."
                className="w-full bg-transparent text-[11.5px] text-[var(--lux-text)] placeholder:text-[var(--lux-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-3 flex flex-col gap-0.5">
            {peopleList.length === 0 ? (
              <p className="px-2.5 py-2 text-[11px] text-[var(--lux-muted)]">
                {peopleQuery ? 'No matching members.' : 'Other active members appear here.'}
              </p>
            ) : (
              peopleList.slice(0, 24).map((person) => {
                const badge = resolveBadgeForMessage(person.uid, 'member', userRoles);
                return (
                  <button
                    key={person.uid}
                    type="button"
                    onClick={() => openDirectMessage(person.uid, person.handle)}
                    className="w-full rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-md border flex items-center justify-center text-[10px] font-semibold shrink-0 ${avatarStyleForHandle(
                          person.handle,
                        )}`}
                      >
                        {person.handle.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="text-xs text-[var(--lux-text)] truncate">
                        {person.handle}
                      </span>
                      {badge && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold border shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <Mail className="w-3 h-3 text-[var(--lux-muted)] group-hover:text-[var(--lux-accent)] shrink-0" />
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Active Conversation Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Channel / DM Bar */}
          <div className="px-4 py-3 border-b border-[var(--lux-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--lux-text)]">
              {activeChannel.kind === 'general' ? (
                <>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 lux-accent-text" />
                    <span className="font-semibold"># general</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
                    {messages.length} msgs · {activeParticipantsCount} active
                  </span>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 lux-accent-text" />
                    <span className="font-semibold">@{activeChannel.handle}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
                    Direct Message · Private 1-on-1
                  </span>
                </>
              )}

              <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-emerald-600 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Safe Filter · Active</span>
              </span>

              {canModerate && (
                <span className="rounded-md px-2 py-0.5 text-[10px] font-semibold border border-purple-500/35 bg-purple-500/15 text-purple-700 dark:text-purple-200">
                  Staff Mod
                </span>
              )}
            </div>

            {firebaseUser && (
              <div className="flex items-center gap-2">
                <label htmlFor="chat-handle-input" className="text-[11px] text-[var(--lux-muted)]">
                  Display Name
                </label>
                <input
                  id="chat-handle-input"
                  type="text"
                  maxLength={24}
                  value={handle}
                  onChange={(e) => handleSaveHandle(e.target.value)}
                  placeholder={accountName || 'Nickname...'}
                  className="w-36 rounded-lg px-2.5 py-1 lux-input-field text-xs placeholder:text-[var(--lux-muted)] focus:outline-none focus:border-[var(--lux-border-strong)]"
                />
              </div>
            )}
          </div>

          {/* Message Feed */}
          <div
            data-testid="chat-message-feed"
            className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-1"
          >
            {activeChannel.kind === 'general' ? (
              messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-1.5 py-12">
                  <p className="text-sm font-medium text-[var(--lux-text)]">No messages yet</p>
                  <p className="text-xs text-[var(--lux-muted)]">
                    Start the conversation below. All messages are filtered and update live.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const prev = idx > 0 ? messages[idx - 1] : null;
                  const isGrouped = Boolean(
                    prev &&
                      prev.authorUid === msg.authorUid &&
                      prev.handle === msg.handle &&
                      !msg.replyToHandle &&
                      Math.abs(msg.createdAtMs - prev.createdAtMs) < 150000,
                  );
                  const isMine = Boolean(firebaseUser && msg.authorUid === firebaseUser.uid);
                  const canDelete = isMine || canModerate;
                  const safeHandle = censorHandle(msg.handle);
                  const safeText = censorText(msg.text);
                  const initials = (safeHandle || '?').slice(0, 2).toUpperCase();
                  const badge = resolveBadgeForMessage(msg.authorUid, msg.role, userRoles);

                  return (
                    <div
                      key={msg.id}
                      className={`group relative rounded-xl px-3 py-1.5 hover:bg-[var(--lux-accent-soft)]/50 transition-colors flex items-start gap-3 ${
                        isGrouped ? 'mt-0' : 'mt-2.5'
                      }`}
                    >
                      {isGrouped ? (
                        <div className="w-8 shrink-0 text-right pt-0.5">
                          <span className="opacity-0 group-hover:opacity-100 font-mono-tabular text-[10px] text-[var(--lux-muted)] transition-opacity">
                            {formatMessageTime(msg.createdAtMs)}
                          </span>
                        </div>
                      ) : (
                        <div
                          aria-hidden="true"
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 ${
                            badge
                              ? 'bg-purple-500/20 text-purple-800 dark:text-purple-100 border-purple-400/35'
                              : avatarStyleForHandle(safeHandle)
                          }`}
                        >
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        {msg.replyToHandle && (
                          <div className="mb-1 pl-2.5 border-l-2 border-[var(--lux-accent)]/60 text-[11px] text-[var(--lux-muted)] truncate">
                            <span className="font-semibold text-[var(--lux-text)]">
                              @{censorHandle(msg.replyToHandle)}
                            </span>
                            {msg.replyToText ? `: ${censorText(msg.replyToText)}` : ''}
                          </div>
                        )}

                        {!isGrouped && (
                          <div className="flex flex-wrap items-center gap-2 mb-0.5">
                            <span className="text-xs font-semibold text-[var(--lux-text)]">
                              {safeHandle}
                            </span>
                            {badge && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border leading-none ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            )}
                            <span className="font-mono-tabular text-[10px] text-[var(--lux-muted)]">
                              {formatMessageTime(msg.createdAtMs)}
                            </span>
                          </div>
                        )}

                        <p className="text-[13.5px] text-[var(--lux-text)] leading-relaxed break-words">
                          {safeText}
                        </p>
                      </div>

                      {/* Message Hover Actions */}
                      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                        {firebaseUser && (
                          <button
                            type="button"
                            onClick={() => handleReplyMention(safeHandle, safeText)}
                            title={`Reply to @${safeHandle}`}
                            aria-label={`Reply to ${safeHandle}`}
                            className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            <CornerUpLeft className="w-3 h-3" />
                          </button>
                        )}
                        {firebaseUser && !isMine && msg.authorUid && (
                          <button
                            type="button"
                            onClick={() => openDirectMessage(msg.authorUid, safeHandle)}
                            title={`Direct Message @${safeHandle}`}
                            aria-label={`Direct Message ${safeHandle}`}
                            className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            <Mail className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, safeText)}
                          title="Copy message"
                          aria-label={`Copy message from ${safeHandle}`}
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void onDeleteMessage(msg.id)}
                            title="Delete message"
                            aria-label={`Delete message from ${safeHandle}`}
                            className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer hover:text-red-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )
            ) : dmMessages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-1.5 py-12">
                <p className="text-sm font-medium text-[var(--lux-text)]">
                  Direct conversation with @{activeChannel.handle}
                </p>
                <p className="text-xs text-[var(--lux-muted)]">
                  Private 1-on-1 messages with automatic filtering. Send the first message below.
                </p>
              </div>
            ) : (
              dmMessages.map((dm, idx) => {
                const prev = idx > 0 ? dmMessages[idx - 1] : null;
                const isGrouped = Boolean(
                  prev &&
                    prev.senderUid === dm.senderUid &&
                    !dm.replyToHandle &&
                    Math.abs(dm.createdAtMs - prev.createdAtMs) < 150000,
                );
                const isMine = Boolean(firebaseUser && dm.senderUid === firebaseUser.uid);
                const safeHandle = censorHandle(dm.senderHandle);
                const safeText = censorText(dm.text);
                const initials = (safeHandle || '?').slice(0, 2).toUpperCase();
                const badge = resolveBadgeForMessage(dm.senderUid, 'member', userRoles);

                return (
                  <div
                    key={dm.id}
                    className={`group relative rounded-xl px-3 py-1.5 hover:bg-[var(--lux-accent-soft)]/50 transition-colors flex items-start gap-3 ${
                      isGrouped ? 'mt-0' : 'mt-2.5'
                    }`}
                  >
                    {isGrouped ? (
                      <div className="w-8 shrink-0 text-right pt-0.5">
                        <span className="opacity-0 group-hover:opacity-100 font-mono-tabular text-[10px] text-[var(--lux-muted)] transition-opacity">
                          {formatMessageTime(dm.createdAtMs)}
                        </span>
                      </div>
                    ) : (
                      <div
                        aria-hidden="true"
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 ${avatarStyleForHandle(
                          safeHandle,
                        )}`}
                      >
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      {dm.replyToHandle && (
                        <div className="mb-1 pl-2.5 border-l-2 border-[var(--lux-accent)]/60 text-[11px] text-[var(--lux-muted)] truncate">
                          <span className="font-semibold text-[var(--lux-text)]">
                            @{censorHandle(dm.replyToHandle)}
                          </span>
                          {dm.replyToText ? `: ${censorText(dm.replyToText)}` : ''}
                        </div>
                      )}

                      {!isGrouped && (
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className="text-xs font-semibold text-[var(--lux-text)]">
                            {safeHandle}
                          </span>
                          {badge && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border leading-none ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          )}
                          <span className="font-mono-tabular text-[10px] text-[var(--lux-muted)]">
                            {formatMessageTime(dm.createdAtMs)}
                          </span>
                        </div>
                      )}
                      <p className="text-[13.5px] text-[var(--lux-text)] leading-relaxed break-words">
                        {safeText}
                      </p>
                    </div>

                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleReplyMention(safeHandle, safeText)}
                        title={`Reply to @${safeHandle}`}
                        aria-label={`Reply to ${safeHandle}`}
                        className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(dm.id, safeText)}
                        title="Copy message"
                        aria-label={`Copy message from ${safeHandle}`}
                        className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                      >
                        {copiedMsgId === dm.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                      {isMine && onDeleteDmMessage && (
                        <button
                          type="button"
                          onClick={() => void onDeleteDmMessage(activeChannel.threadId, dm.id)}
                          title="Delete DM"
                          aria-label="Delete DM"
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer hover:text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Auth Gate or Message Composer */}
          <div className="p-3 sm:p-4 border-t border-[var(--lux-border)] flex flex-col gap-2.5">
            {isMuted ? (
              <div className="rounded-xl px-3.5 py-2.5 bg-red-500/15 border border-red-500/30 flex items-center gap-2 text-xs text-red-700 dark:text-red-200">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Your account is muted by an administrator.</span>
              </div>
            ) : activeChannel.kind === 'general' && chatLocked && !canModerate ? (
              <div className="rounded-xl px-3.5 py-2.5 lux-input-field flex items-center gap-2 text-xs text-[var(--lux-muted)]">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Chatroom is currently locked by an operator.</span>
              </div>
            ) : !firebaseUser ? (
              <form onSubmit={handleAuthSubmit} className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="tablist"
                      aria-label="Chat authentication mode"
                      className="inline-flex items-center gap-1 p-0.5 rounded-lg lux-input-field"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authMode === 'login'}
                        onClick={() => {
                          setAuthMode('login');
                          setErrorMsg(null);
                        }}
                        className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          authMode === 'login'
                            ? 'lux-btn-primary font-semibold'
                            : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                        }`}
                      >
                        Log In
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authMode === 'signup'}
                        onClick={() => {
                          setAuthMode('signup');
                          setErrorMsg(null);
                        }}
                        className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          authMode === 'signup'
                            ? 'lux-btn-primary font-semibold'
                            : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                        }`}
                      >
                        Sign Up
                      </button>
                    </div>

                    {onSignInGoogle && (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleGoogleSignIn()}
                        className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.5z" fill="#4285F4" />
                          <path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.4-2.6c-.9.6-2.1 1-3.3 1-2.5 0-4.7-1.7-5.5-4H3v2.7C4.7 19.9 8.1 22 12 22z" fill="#34A853" />
                          <path d="M6.5 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.3H3C2.4 8.7 2 10.3 2 12s.4 3.3 1 4.7L6.5 14z" fill="#FBBC05" />
                          <path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8C17 3.1 14.7 2 12 2 8.1 2 4.7 4.1 3 7.3L6.5 10c.8-2.3 3-4 5.5-4z" fill="#EA4335" />
                        </svg>
                        <span>Continue with Google</span>
                      </button>
                    )}
                  </div>

                  <span className="text-[11px] text-[var(--lux-muted)]">
                    {authMode === 'signup'
                      ? 'Use Google instant login or pick a handle & password (6+ chars)'
                      : 'Sign in with Google or your chatroom handle'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <label htmlFor="chat-auth-username" className="sr-only">
                      Username
                    </label>
                    <input
                      id="chat-auth-username"
                      type="text"
                      autoComplete="username"
                      maxLength={24}
                      disabled={authBusy}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Username"
                      className="w-full rounded-xl px-3.5 py-2 lux-input-field text-xs placeholder:text-[var(--lux-muted)] focus:outline-none focus:border-[var(--lux-border-strong)]"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label htmlFor="chat-auth-password" className="sr-only">
                      Password
                    </label>
                    <input
                      id="chat-auth-password"
                      type="password"
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      disabled={authBusy}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Password (min 6 chars)"
                      className="w-full rounded-xl px-3.5 py-2 lux-input-field text-xs placeholder:text-[var(--lux-muted)] focus:outline-none focus:border-[var(--lux-border-strong)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="sm:col-span-3 lux-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {authMode === 'signup' ? (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{authBusy ? 'Creating...' : 'Create Account'}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{authBusy ? 'Logging in...' : 'Log In'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSendSubmit} className="flex flex-col gap-2">
                {replyTo && (
                  <div className="rounded-lg px-3 py-1.5 lux-input-field flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--lux-muted)] truncate">
                      Replying to <strong className="text-[var(--lux-text)]">@{replyTo.handle}</strong>:{' '}
                      <span>{replyTo.text}</span>
                    </span>
                    <button
                      type="button"
                      aria-label="Cancel reply"
                      onClick={() => setReplyTo(null)}
                      className="text-[var(--lux-muted)] hover:text-[var(--lux-text)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => `${prev}${em}`.slice(0, 400));
                          composerRef.current?.focus();
                        }}
                        className="rounded-md px-1.5 py-0.5 text-xs hover:bg-[var(--lux-accent-soft)] transition-colors cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                    {draftHasFilteredTerms && (
                      <span className="ml-2 text-[10.5px] font-mono-tabular text-amber-500 dark:text-amber-300">
                        Profanity will be censored
                      </span>
                    )}
                  </div>
                  <span className="font-mono-tabular text-[10px] text-[var(--lux-muted)]">
                    {draft.length}/400
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="chat-message-input" className="sr-only">
                    Chat message
                  </label>
                  <input
                    ref={composerRef}
                    id="chat-message-input"
                    type="text"
                    maxLength={400}
                    disabled={sending}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={
                      activeChannel.kind === 'dm'
                        ? `Message @${activeChannel.handle} privately...`
                        : `Message #general as ${censorHandle(handle.trim() || accountName) || 'member'}...`
                    }
                    className="flex-1 rounded-xl px-3.5 py-2.5 lux-input-field text-sm placeholder:text-[var(--lux-muted)] focus:outline-none focus:border-[var(--lux-border-strong)]"
                  />
                  <button
                    type="submit"
                    disabled={sending || cooldownRemainingMs > 0}
                    className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {cooldownRemainingMs > 0
                        ? `${(cooldownRemainingMs / 1000).toFixed(1)}s`
                        : sending
                          ? 'Sending'
                          : 'Send'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {errorMsg && (
              <p role="alert" className="text-xs text-red-500 dark:text-red-400 px-1">
                {errorMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
