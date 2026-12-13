import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from '@supabase/supabase-js';
import type { ChatMessageItem } from './firebaseSync';
import type { AdminSiteConfig } from './adminAuth';
import type { PortalSettings } from './portalLogic';
import type { ThemeSettings } from './themes';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  autoSyncSettings: boolean;
}

export interface SupabasePresencePeer {
  sessionId: string;
  handle: string;
  activeTab: string;
  joinedAt: number;
}

export interface SupabaseSyncStatus {
  configured: boolean;
  connected: boolean;
  channelState: 'idle' | 'connecting' | 'subscribed' | 'error';
  onlineCount: number;
  peers: SupabasePresencePeer[];
  lastSyncedAt: number | null;
  lastError: string | null;
}

export const SUPABASE_STORAGE_KEY = 'lux_supabase_config_v1';

export const SUPABASE_SCHEMA_SQL = `-- Optional Postgres tables for durable Supabase persistence alongside live Broadcast/Presence
create table if not exists public.lux_chat_messages (
  id text primary key,
  author_uid text not null,
  handle text not null,
  text text not null,
  role text not null default 'member',
  reply_to_handle text,
  reply_to_text text,
  created_at_ms bigint not null
);

create table if not exists public.lux_user_settings (
  profile_key text primary key,
  theme jsonb not null,
  settings jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.lux_site_config (
  id text primary key,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.lux_chat_messages enable row level security;
alter table public.lux_user_settings enable row level security;
alter table public.lux_site_config enable row level security;

create policy "lux_chat_read" on public.lux_chat_messages for select using (true);
create policy "lux_chat_insert" on public.lux_chat_messages for insert with check (char_length(text) <= 400);
create policy "lux_settings_rw" on public.lux_user_settings for all using (true) with check (true);
create policy "lux_site_read" on public.lux_site_config for select using (true);

alter publication supabase_realtime add table public.lux_chat_messages;
alter publication supabase_realtime add table public.lux_site_config;`;

function readEnvSupabaseDefaults(): { url: string; anonKey: string } {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return {
      url: String(env?.VITE_SUPABASE_URL ?? '').trim(),
      anonKey: String(env?.VITE_SUPABASE_ANON_KEY ?? '').trim(),
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function validateSupabaseUrl(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
    if (parsed.protocol === 'http:') {
      return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    }
    return false;
  } catch {
    return false;
  }
}

export function normalizeSupabaseConfig(raw: unknown): SupabaseConfig {
  const envDefaults = readEnvSupabaseDefaults();
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<SupabaseConfig>;
  const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : envDefaults.url;
  const rawKey = typeof obj.anonKey === 'string' ? obj.anonKey.trim() : envDefaults.anonKey;
  const hasCreds = validateSupabaseUrl(rawUrl) && rawKey.length >= 16;

  return {
    url: rawUrl.slice(0, 320),
    anonKey: rawKey.slice(0, 600),
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : hasCreds,
    autoSyncSettings:
      typeof obj.autoSyncSettings === 'boolean' ? obj.autoSyncSettings : true,
  };
}

export function isSupabaseConfigured(cfg: SupabaseConfig): boolean {
  return Boolean(cfg.enabled && validateSupabaseUrl(cfg.url) && cfg.anonKey.trim().length >= 16);
}

export function readStoredSupabaseConfig(): SupabaseConfig {
  try {
    if (typeof localStorage === 'undefined') return normalizeSupabaseConfig(null);
    const raw = localStorage.getItem(SUPABASE_STORAGE_KEY);
    if (!raw) return normalizeSupabaseConfig(null);
    return normalizeSupabaseConfig(JSON.parse(raw));
  } catch {
    return normalizeSupabaseConfig(null);
  }
}

export function saveStoredSupabaseConfig(config: SupabaseConfig): SupabaseConfig {
  const normalized = normalizeSupabaseConfig(config);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SUPABASE_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function clearStoredSupabaseConfig(): SupabaseConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SUPABASE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return normalizeSupabaseConfig(null);
}

export function getOrCreateSupabaseClientId(): string {
  const key = 'lux_supabase_client_id_v1';
  try {
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const created = `lux_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      sessionStorage.setItem(key, created);
      return created;
    }
  } catch {
    // ignore
  }
  return `lux_${Math.random().toString(36).slice(2, 10)}`;
}

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;
let activeChannel: RealtimeChannel | null = null;

export function getSupabaseClient(cfg: SupabaseConfig): SupabaseClient | null {
  if (!isSupabaseConfigured(cfg)) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === sig) {
    return cachedClient;
  }
  cachedKey = sig;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  return cachedClient;
}

export async function testSupabaseConnection(
  cfg: SupabaseConfig,
): Promise<{ ok: boolean; latencyMs?: number; detail: string }> {
  const norm = normalizeSupabaseConfig(cfg);
  if (!validateSupabaseUrl(norm.url) || norm.anonKey.trim().length < 16) {
    return {
      ok: false,
      detail: 'Provide a valid HTTPS Supabase project URL and public anon key.',
    };
  }
  const started = performance.now();
  try {
    const res = await fetch(`${norm.url.replace(/\/+$/, '')}/rest/v1/`, {
      method: 'GET',
      headers: {
        apikey: norm.anonKey,
        Authorization: `Bearer ${norm.anonKey}`,
      },
    });
    const latencyMs = Math.round(performance.now() - started);
    if (res.ok || res.status === 401 || res.status === 404) {
      return {
        ok: true,
        latencyMs,
        detail: `Supabase endpoint reachable (${latencyMs}ms)`,
      };
    }
    return {
      ok: false,
      latencyMs,
      detail: `Supabase responded with HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      detail: err instanceof Error ? err.message : 'Network error reaching Supabase.',
    };
  }
}

export interface SupabaseRealtimeCallbacks {
  sessionId: string;
  handle: string;
  activeTab: string;
  onStatus: (status: SupabaseSyncStatus) => void;
  onChatBroadcast?: (msg: ChatMessageItem) => void;
  onSettingsBroadcast?: (payload: {
    senderId: string;
    theme?: Partial<ThemeSettings>;
    settings?: Partial<PortalSettings>;
  }) => void;
  onSiteConfigBroadcast?: (config: AdminSiteConfig) => void;
}

export function subscribeSupabaseRealtime(
  cfg: SupabaseConfig,
  callbacks: SupabaseRealtimeCallbacks,
): {
  unsubscribe: () => void;
  updatePresence: (handle: string, activeTab: string) => void;
} {
  const client = getSupabaseClient(cfg);
  if (!client) {
    activeChannel = null;
    callbacks.onStatus({
      configured: false,
      connected: false,
      channelState: 'idle',
      onlineCount: 0,
      peers: [],
      lastSyncedAt: null,
      lastError: null,
    });
    return {
      unsubscribe: () => {},
      updatePresence: () => {},
    };
  }

  callbacks.onStatus({
    configured: true,
    connected: false,
    channelState: 'connecting',
    onlineCount: 0,
    peers: [],
    lastSyncedAt: null,
    lastError: null,
  });

  const channel = client.channel('lux:portal-live', {
    config: {
      presence: { key: callbacks.sessionId },
      broadcast: { self: false },
    },
  });
  activeChannel = channel;

  let currentHandle = callbacks.handle;
  let currentTab = callbacks.activeTab;

  const extractPeers = (): SupabasePresencePeer[] => {
    const state = channel.presenceState<SupabasePresencePeer>();
    const peers: SupabasePresencePeer[] = [];
    for (const [key, list] of Object.entries(state)) {
      if (Array.isArray(list) && list.length > 0) {
        const latest = list[0];
        peers.push({
          sessionId: latest.sessionId || key,
          handle: latest.handle || 'Guest',
          activeTab: latest.activeTab || 'home',
          joinedAt: Number(latest.joinedAt) || Date.now(),
        });
      }
    }
    return peers;
  };

  channel.on('presence', { event: 'sync' }, () => {
    const peers = extractPeers();
    callbacks.onStatus({
      configured: true,
      connected: true,
      channelState: 'subscribed',
      onlineCount: Math.max(1, peers.length),
      peers,
      lastSyncedAt: Date.now(),
      lastError: null,
    });
  });

  channel.on('broadcast', { event: 'chat_message' }, ({ payload }) => {
    const raw = (payload && typeof payload === 'object' ? payload : null) as
      | Partial<ChatMessageItem>
      | null;
    if (!raw || typeof raw.text !== 'string' || !raw.text.trim()) return;
    callbacks.onChatBroadcast?.({
      id: String(raw.id || `sb_${Date.now()}`),
      authorUid: String(raw.authorUid || 'supabase-live'),
      handle: String(raw.handle || 'Member').slice(0, 24),
      text: raw.text.slice(0, 400),
      role: raw.role || 'member',
      ...(raw.replyToHandle ? { replyToHandle: String(raw.replyToHandle) } : {}),
      ...(raw.replyToText ? { replyToText: String(raw.replyToText) } : {}),
      createdAtMs: Number(raw.createdAtMs) || Date.now(),
    });
  });

  channel.on('broadcast', { event: 'settings_sync' }, ({ payload }) => {
    const data = payload as {
      senderId?: string;
      theme?: Partial<ThemeSettings>;
      settings?: Partial<PortalSettings>;
    } | null;
    if (!data || data.senderId === callbacks.sessionId) return;
    callbacks.onSettingsBroadcast?.({
      senderId: String(data.senderId || ''),
      theme: data.theme,
      settings: data.settings,
    });
  });

  channel.on('broadcast', { event: 'site_config_sync' }, ({ payload }) => {
    const data = payload as { config?: AdminSiteConfig } | null;
    if (data?.config) {
      callbacks.onSiteConfigBroadcast?.(data.config);
    }
  });

  channel.on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'lux_chat_messages' },
    (payload) => {
      const row = payload.new as Record<string, unknown> | undefined;
      if (!row || typeof row.text !== 'string') return;
      callbacks.onChatBroadcast?.({
        id: String(row.id || `pg_${Date.now()}`),
        authorUid: String(row.author_uid || 'supabase-db'),
        handle: String(row.handle || 'Member').slice(0, 24),
        text: row.text.slice(0, 400),
        role: (String(row.role || 'member') as ChatMessageItem['role']) || 'member',
        ...(typeof row.reply_to_handle === 'string' && row.reply_to_handle
          ? { replyToHandle: row.reply_to_handle }
          : {}),
        ...(typeof row.reply_to_text === 'string' && row.reply_to_text
          ? { replyToText: row.reply_to_text }
          : {}),
        createdAtMs: Number(row.created_at_ms) || Date.now(),
      });
    },
  );

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel.track({
        sessionId: callbacks.sessionId,
        handle: currentHandle || 'Guest',
        activeTab: currentTab || 'home',
        joinedAt: Date.now(),
      });
      const peers = extractPeers();
      callbacks.onStatus({
        configured: true,
        connected: true,
        channelState: 'subscribed',
        onlineCount: Math.max(1, peers.length),
        peers,
        lastSyncedAt: Date.now(),
        lastError: null,
      });
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      callbacks.onStatus({
        configured: true,
        connected: false,
        channelState: 'error',
        onlineCount: 0,
        peers: [],
        lastSyncedAt: null,
        lastError: `Supabase Realtime status: ${status}`,
      });
    }
  });

  return {
    unsubscribe: () => {
      if (activeChannel === channel) activeChannel = null;
      void client.removeChannel(channel);
    },
    updatePresence: (handle: string, activeTab: string) => {
      currentHandle = handle;
      currentTab = activeTab;
      if (activeChannel === channel) {
        void channel.track({
          sessionId: callbacks.sessionId,
          handle: currentHandle || 'Guest',
          activeTab: currentTab || 'home',
          joinedAt: Date.now(),
        });
      }
    },
  };
}

export async function broadcastSupabaseChatMessage(
  cfg: SupabaseConfig,
  message: ChatMessageItem,
): Promise<void> {
  if (!isSupabaseConfigured(cfg)) return;
  if (activeChannel) {
    try {
      await activeChannel.send({
        type: 'broadcast',
        event: 'chat_message',
        payload: message,
      });
    } catch {
      // ignore non-fatal broadcast hiccup
    }
  }
  const client = getSupabaseClient(cfg);
  if (client) {
    try {
      await client.from('lux_chat_messages').insert({
        id: message.id,
        author_uid: message.authorUid,
        handle: message.handle,
        text: message.text,
        role: message.role,
        reply_to_handle: message.replyToHandle ?? null,
        reply_to_text: message.replyToText ?? null,
        created_at_ms: message.createdAtMs,
      });
    } catch {
      // optional Postgres table might not exist yet; Realtime broadcast already delivered
    }
  }
}

export async function broadcastSupabaseSettingsSync(
  cfg: SupabaseConfig,
  payload: {
    senderId: string;
    profileKey?: string;
    theme: ThemeSettings;
    settings: PortalSettings;
  },
): Promise<void> {
  if (!isSupabaseConfigured(cfg) || !cfg.autoSyncSettings) return;
  if (activeChannel) {
    try {
      await activeChannel.send({
        type: 'broadcast',
        event: 'settings_sync',
        payload: {
          senderId: payload.senderId,
          theme: payload.theme,
          settings: payload.settings,
        },
      });
    } catch {
      // ignore non-fatal broadcast hiccup
    }
  }
  const client = getSupabaseClient(cfg);
  if (client && payload.profileKey) {
    try {
      await client.from('lux_user_settings').upsert({
        profile_key: payload.profileKey,
        theme: payload.theme,
        settings: payload.settings,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // optional table may not be provisioned yet
    }
  }
}

export async function broadcastSupabaseSiteConfig(
  cfg: SupabaseConfig,
  config: AdminSiteConfig,
): Promise<void> {
  if (!isSupabaseConfigured(cfg)) return;
  if (activeChannel) {
    try {
      await activeChannel.send({
        type: 'broadcast',
        event: 'site_config_sync',
        payload: { config },
      });
    } catch {
      // ignore
    }
  }
}
