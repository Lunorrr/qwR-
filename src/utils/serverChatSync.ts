import type {
  ChatMessageItem,
  ChatMessageRole,
  DirectoryUserItem,
  DmMessageItem,
  DmThreadItem,
} from './firebaseSync';
import { buildDmThreadId } from './chatAuthHelpers';

export const SERVER_CHAT_TOKEN_KEY = 'lux_chat_server_token_v1';
export const SERVER_CHAT_USER_KEY = 'lux_chat_server_user_v1';

export interface ServerChatUser {
  uid: string;
  displayName: string;
  handle: string;
  isServerAccount: true;
}

export function readStoredServerChatSession(): {
  token: string;
  user: ServerChatUser;
} | null {
  try {
    const token = localStorage.getItem(SERVER_CHAT_TOKEN_KEY) || '';
    const rawUser = localStorage.getItem(SERVER_CHAT_USER_KEY) || '';
    if (!token || !rawUser) return null;
    const parsed = JSON.parse(rawUser) as Partial<ServerChatUser>;
    if (!parsed.uid || !parsed.handle) return null;
    return {
      token,
      user: {
        uid: String(parsed.uid),
        displayName: String(parsed.displayName || parsed.handle),
        handle: String(parsed.handle),
        isServerAccount: true,
      },
    };
  } catch {
    return null;
  }
}

export function saveStoredServerChatSession(token: string, user: ServerChatUser): void {
  try {
    localStorage.setItem(SERVER_CHAT_TOKEN_KEY, token);
    localStorage.setItem(SERVER_CHAT_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredServerChatSession(): void {
  try {
    localStorage.removeItem(SERVER_CHAT_TOKEN_KEY);
    localStorage.removeItem(SERVER_CHAT_USER_KEY);
  } catch {
    // ignore
  }
}

function authHeaders(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function signUpServerChatUser(
  username: string,
  password: string,
): Promise<{ token: string; user: ServerChatUser }> {
  const res = await fetch('/api/chat/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    token?: string;
    user?: { uid: string; handle: string };
  } | null;
  if (!res.ok || !data?.ok || !data.token || !data.user) {
    throw new Error(data?.error || 'Unable to create chat account.');
  }
  const user: ServerChatUser = {
    uid: data.user.uid,
    displayName: data.user.handle,
    handle: data.user.handle,
    isServerAccount: true,
  };
  saveStoredServerChatSession(data.token, user);
  return { token: data.token, user };
}

export async function signInServerChatUser(
  username: string,
  password: string,
): Promise<{ token: string; user: ServerChatUser }> {
  const res = await fetch('/api/chat/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    token?: string;
    user?: { uid: string; handle: string };
  } | null;
  if (!res.ok || !data?.ok || !data.token || !data.user) {
    throw new Error(data?.error || 'Incorrect username or password.');
  }
  const user: ServerChatUser = {
    uid: data.user.uid,
    displayName: data.user.handle,
    handle: data.user.handle,
    isServerAccount: true,
  };
  saveStoredServerChatSession(data.token, user);
  return { token: data.token, user };
}

export async function verifyServerChatSession(
  token: string,
): Promise<ServerChatUser | null> {
  if (!token) return null;
  try {
    const res = await fetch('/api/chat/auth/me', {
      headers: authHeaders(token),
    });
    if (!res.ok) {
      if (res.status === 401) {
        clearStoredServerChatSession();
      }
      return null;
    }
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      user?: { uid: string; handle: string };
    } | null;
    if (!data?.ok || !data.user?.uid) return null;
    const user: ServerChatUser = {
      uid: data.user.uid,
      displayName: data.user.handle,
      handle: data.user.handle,
      isServerAccount: true,
    };
    saveStoredServerChatSession(token, user);
    return user;
  } catch {
    return null;
  }
}

export async function updateServerChatHandle(
  token: string,
  handle: string,
): Promise<void> {
  if (!token || !handle.trim()) return;
  await fetch('/api/chat/handle', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(token),
    },
    body: JSON.stringify({ handle }),
  }).catch(() => null);
}

export async function fetchServerChatState(token?: string | null): Promise<{
  ok: boolean;
  messages: ChatMessageItem[];
  directory: DirectoryUserItem[];
  dmThreads: DmThreadItem[];
} | null> {
  try {
    const res = await fetch('/api/chat/state', {
      headers: authHeaders(token),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      messages?: ChatMessageItem[];
      directory?: DirectoryUserItem[];
      dmThreads?: DmThreadItem[];
    };
    if (!data?.ok) return null;
    return {
      ok: true,
      messages: Array.isArray(data.messages) ? data.messages : [],
      directory: Array.isArray(data.directory) ? data.directory : [],
      dmThreads: Array.isArray(data.dmThreads) ? data.dmThreads : [],
    };
  } catch {
    return null;
  }
}

export async function sendServerChatMessage(input: {
  token: string;
  handle: string;
  text: string;
  role: ChatMessageRole;
  replyTo?: { handle: string; text: string } | null;
}): Promise<void> {
  const res = await fetch('/api/chat/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(input.token),
    },
    body: JSON.stringify({
      handle: input.handle,
      text: input.text,
      role: input.role,
      replyTo: input.replyTo || undefined,
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to send message.');
  }
}

export async function deleteServerChatMessage(
  messageId: string,
  token?: string | null,
  adminToken?: string | null,
): Promise<void> {
  const bearer = adminToken || token || '';
  const res = await fetch(`/api/chat/messages/${encodeURIComponent(messageId)}`, {
    method: 'DELETE',
    headers: authHeaders(bearer),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Unable to delete message.');
  }
}

export async function fetchServerDmMessages(
  threadId: string,
  token: string,
): Promise<DmMessageItem[]> {
  if (!threadId || !token) return [];
  try {
    const res = await fetch(
      `/api/chat/dm/messages?threadId=${encodeURIComponent(threadId)}`,
      { headers: authHeaders(token) },
    );
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      messages?: DmMessageItem[];
    } | null;
    return data?.ok && Array.isArray(data.messages) ? data.messages : [];
  } catch {
    return [];
  }
}

export async function sendServerDmMessage(input: {
  token: string;
  myUid: string;
  myHandle: string;
  targetUid: string;
  targetHandle: string;
  text: string;
  replyTo?: { handle: string; text: string } | null;
}): Promise<string> {
  const threadId = buildDmThreadId(input.myUid, input.targetUid);
  const res = await fetch('/api/chat/dm/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(input.token),
    },
    body: JSON.stringify({
      threadId,
      myHandle: input.myHandle,
      targetUid: input.targetUid,
      targetHandle: input.targetHandle,
      text: input.text,
      replyTo: input.replyTo || undefined,
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    threadId?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to send DM.');
  }
  return data.threadId || threadId;
}

export async function deleteServerDmMessage(
  threadId: string,
  messageId: string,
  token: string,
): Promise<void> {
  const res = await fetch(
    `/api/chat/dm/messages/${encodeURIComponent(messageId)}?threadId=${encodeURIComponent(threadId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
  );
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Unable to delete DM.');
  }
}

export function mergeChatMessages(
  cloudMessages: ChatMessageItem[],
  serverMessages: ChatMessageItem[],
): ChatMessageItem[] {
  const byId = new Map<string, ChatMessageItem>();
  for (const m of serverMessages) {
    byId.set(m.id, m);
  }
  for (const m of cloudMessages) {
    byId.set(m.id, m);
  }
  return Array.from(byId.values())
    .sort((a, b) => a.createdAtMs - b.createdAtMs)
    .slice(-80);
}

export function mergeDirectoryUsers(
  cloudUsers: DirectoryUserItem[],
  serverUsers: DirectoryUserItem[],
): DirectoryUserItem[] {
  const byUid = new Map<string, DirectoryUserItem>();
  for (const u of serverUsers) {
    byUid.set(u.uid, u);
  }
  for (const u of cloudUsers) {
    const prev = byUid.get(u.uid);
    if (!prev || u.updatedAtMs >= prev.updatedAtMs) {
      byUid.set(u.uid, u);
    }
  }
  return Array.from(byUid.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}
