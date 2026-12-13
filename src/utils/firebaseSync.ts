import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  OperationType,
  getFirebaseAuth,
  getFirebaseDb,
  getGoogleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
} from '../firebase';
import {
  DEFAULT_ADMIN_SITE_CONFIG,
  USER_ROLE_META,
  normalizeAdminSiteConfig,
  type AdminSiteConfig,
  type RoleBadgeColor,
  type UserRoleId,
} from './adminAuth';
import type { CloudProxyNode, CloudProxyNodeKind } from './proxyEngine';
import {
  buildDmThreadId,
  mapChatAuthError,
  usernameToSyntheticEmail,
  validateChatPassword,
  validateChatUsername,
} from './chatAuthHelpers';
export { buildDmThreadId };
import { censorHandle, censorText } from './profanityFilter';
import {
  normalizeThemeSettings,
  type GlassIntensity,
  type ThemeMode,
  type ThemeSettings,
  type VisualizerMode,
} from './themes';
import type { PortalSettings } from './portalLogic';

export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'lunor2875@gmail.com',
  'noirmusicsupport@gmail.com',
] as const;
export const BOOTSTRAPPED_ADMIN_EMAIL = BOOTSTRAPPED_ADMIN_EMAILS[0];

export type ChatMessageRole =
  | 'member'
  | 'operator'
  | 'owner'
  | 'admin'
  | 'moderator'
  | 'vip'
  | 'supporter';

export interface ChatMessageItem {
  id: string;
  authorUid: string;
  handle: string;
  text: string;
  role: ChatMessageRole;
  replyToHandle?: string;
  replyToText?: string;
  createdAtMs: number;
}

export interface DirectoryUserItem {
  uid: string;
  handle: string;
  updatedAtMs: number;
}

export interface UserRoleItem {
  uid: string;
  role: UserRoleId;
  customTitle: string;
  badgeColor: RoleBadgeColor;
  updatedBy: string;
  updatedAtMs: number;
}

export interface AdminOperatorItem {
  uid: string;
  label: string;
  addedBy: string;
  createdAtMs: number;
}

export interface DmThreadItem {
  id: string;
  participants: string[];
  uidA: string;
  uidB: string;
  handleA: string;
  handleB: string;
  lastMessageText: string;
  lastSenderUid: string;
  updatedAtMs: number;
}

export interface DmMessageItem {
  id: string;
  senderUid: string;
  senderHandle: string;
  text: string;
  replyToHandle?: string;
  replyToText?: string;
  createdAtMs: number;
}

export interface CloudSyncStatus {
  configured: boolean;
  connected: boolean;
  lastError: string | null;
}

export interface UserCloudSettings {
  uid: string;
  themeMode: ThemeMode;
  themePreset: string;
  bgColor: string;
  surfaceColor: string;
  accentColor: string;
  glassIntensity: GlassIntensity;
  smoothTransitions: boolean;
  visualizerMode: VisualizerMode;
  visualizerSensitivity: number;
  proxyEngine: PortalSettings['proxyEngine'];
  corsRelayUrl: string;
  wispUrl: string;
  customProxyUrl: string;
  searchEngine: PortalSettings['searchEngine'];
  tabCloak: PortalSettings['tabCloak'];
  supabaseAutoSync: boolean;
  updatedAtMs: number;
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

export function siteConfigDocToAdminConfig(raw: Record<string, unknown>): AdminSiteConfig {
  return normalizeAdminSiteConfig({
    lockdownEnabled: raw.lockdownEnabled,
    lockdownTitle: raw.lockdownTitle,
    lockdownMessage: raw.lockdownMessage,
    announcement: {
      enabled: raw.announcementEnabled,
      text: raw.announcementText,
      tone: raw.announcementTone,
      pinned: raw.announcementPinned,
      dismissible: raw.announcementDismissible,
    },
    features: {
      appsEnabled: raw.appsEnabled,
      gamesEnabled: raw.gamesEnabled,
      chatEnabled: raw.chatEnabled,
      chatLocked: raw.chatLocked,
      chatSlowmodeSeconds: raw.chatSlowmodeSeconds,
      protectSource: raw.protectSource,
      settingsEnabled: raw.settingsEnabled,
      aboutBlankEnabled: raw.aboutBlankEnabled,
      disableAds: raw.disableAds,
    },
    cloudProxy: {
      enabled: raw.cloudProxyEnabled,
      corsRelayUrl: raw.cloudRelayUrl,
      wispUrl: raw.cloudWispUrl,
      customProxyUrl: raw.cloudCustomProxyUrl,
    },
    pinnedGameIds: raw.pinnedGameIds,
    disabledGameIds: raw.disabledGameIds,
  });
}

export function adminConfigToFirestorePayload(config: AdminSiteConfig, uid: string) {
  const safe = normalizeAdminSiteConfig(config);
  return {
    lockdownEnabled: safe.lockdownEnabled,
    lockdownTitle: safe.lockdownTitle.trim() || DEFAULT_ADMIN_SITE_CONFIG.lockdownTitle,
    lockdownMessage: safe.lockdownMessage.trim() || DEFAULT_ADMIN_SITE_CONFIG.lockdownMessage,
    announcementEnabled: safe.announcement.enabled,
    announcementText: safe.announcement.text.slice(0, 500),
    announcementTone: safe.announcement.tone,
    announcementPinned: safe.announcement.pinned,
    announcementDismissible: safe.announcement.dismissible,
    appsEnabled: safe.features.appsEnabled,
    gamesEnabled: safe.features.gamesEnabled,
    chatEnabled: safe.features.chatEnabled,
    chatLocked: safe.features.chatLocked,
    chatSlowmodeSeconds: safe.features.chatSlowmodeSeconds,
    protectSource: safe.features.protectSource,
    settingsEnabled: safe.features.settingsEnabled,
    aboutBlankEnabled: safe.features.aboutBlankEnabled,
    disableAds: safe.features.disableAds,
    pinnedGameIds: safe.pinnedGameIds.slice(0, 100),
    disabledGameIds: safe.disabledGameIds.slice(0, 300),
    cloudProxyEnabled: safe.cloudProxy.enabled,
    cloudRelayUrl: safe.cloudProxy.corsRelayUrl.slice(0, 400),
    cloudWispUrl: safe.cloudProxy.wispUrl.slice(0, 400),
    cloudCustomProxyUrl: safe.cloudProxy.customProxyUrl.slice(0, 400),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
}

export function mapFirebaseAdminError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${host}" is not in Firebase Console -> Authentication -> Settings -> Authorized domains. Add it there, or use Server Operator Passcode below.`;
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Allow popups or use Redirect Sign-In.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (msg.includes('auth/operation-not-supported-in-this-environment') || msg.includes('origin')) {
    return 'Embedded/SVG sandbox blocks Google popups here. Open a normal https:// mirror (e.g. GitHub Pages or your Express server) or use Server Operator Passcode.';
  }
  if (msg.includes('Missing or insufficient permissions')) {
    return 'Firestore rejected the request. Publish the updated firestore.rules in Firebase Console or verify your Google Admin account.';
  }
  return msg || 'Authentication failed.';
}

export function subscribeFirebaseAuth(
  onChange: (user: User | null) => void,
): Unsubscribe {
  const auth = getFirebaseAuth();
  if (!auth) {
    onChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, onChange);
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGooglePopup(): Promise<User | null> {
  const auth = getFirebaseAuth();
  const googleProvider = getGoogleProvider();
  if (!auth || !googleProvider) {
    throw new Error('Authentication service is unavailable.');
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    throw new Error(mapFirebaseAdminError(err));
  }
}

export async function signInWithGoogleRedirectFallback(): Promise<void> {
  const auth = getFirebaseAuth();
  const googleProvider = getGoogleProvider();
  if (!auth || !googleProvider) {
    throw new Error('Authentication service is unavailable.');
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'about:' ||
      window.location.protocol === 'blob:' ||
      window.location.origin === 'null')
  ) {
    throw new Error(
      'Cannot run Google Redirect inside a cloaked SVG/about:blank frame. Open your direct GitHub Pages or server domain, or unlock via Server Operator Passcode.',
    );
  }
  await signInWithRedirect(auth, googleProvider);
}

export async function signUpChatUser(usernameRaw: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is unavailable.');
  }
  const uCheck = validateChatUsername(usernameRaw);
  if (!uCheck.ok) {
    throw new Error(uCheck.error || 'Invalid username.');
  }
  const pCheck = validateChatPassword(password);
  if (!pCheck.ok) {
    throw new Error(pCheck.error || 'Invalid password.');
  }

  const safeHandle = censorHandle(uCheck.username);
  const email = usernameToSyntheticEmail(uCheck.username);
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: safeHandle });
    void upsertUserDirectoryEntry(safeHandle);
    return cred.user;
  } catch (err) {
    throw new Error(mapChatAuthError(err));
  }
}

export async function signInChatUser(usernameRaw: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Authentication service is unavailable.');
  }
  const uCheck = validateChatUsername(usernameRaw);
  if (!uCheck.ok) {
    throw new Error(uCheck.error || 'Invalid username.');
  }
  const pCheck = validateChatPassword(password);
  if (!pCheck.ok) {
    throw new Error(pCheck.error || 'Invalid password.');
  }

  const safeHandle = censorHandle(uCheck.username);
  const email = usernameToSyntheticEmail(uCheck.username);
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (!cred.user.displayName) {
      await updateProfile(cred.user, { displayName: safeHandle });
    }
    void upsertUserDirectoryEntry(cred.user.displayName || safeHandle);
    return cred.user;
  } catch (err) {
    throw new Error(mapChatAuthError(err));
  }
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function checkIsCloudAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const emailLower = user.email?.toLowerCase() ?? '';
  if ((BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(emailLower)) return true;
  const db = getFirebaseDb();
  if (!db) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeSiteConfig(
  onData: (config: AdminSiteConfig | null) => void,
  onStatus?: (status: CloudSyncStatus) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !isFirebaseConfigured()) {
    onStatus?.({ configured: false, connected: false, lastError: 'Firebase keys not configured' });
    return () => {};
  }

  const ref = doc(db, 'siteConfig', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      onStatus?.({ configured: true, connected: true, lastError: null });
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(siteConfigDocToAdminConfig(snap.data() as Record<string, unknown>));
    },
    (error) => {
      onStatus?.({
        configured: true,
        connected: false,
        lastError: mapFirebaseAdminError(error),
      });
    },
  );
}

export async function publishSiteConfigToCloud(config: AdminSiteConfig): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Sign in with your verified Google Admin account to sync changes to Firebase.');
  }
  const ref = doc(db, 'siteConfig', 'global');
  const payload = adminConfigToFirestorePayload(config, auth.currentUser.uid);
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/global');
  }
}

export function subscribeProxyNodes(
  onData: (nodes: CloudProxyNode[]) => void,
  includeDisabled = false,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }

  const colRef = collection(db, 'proxyNodes');
  const q = includeDisabled
    ? query(colRef, limit(50))
    : query(colRef, where('enabled', '==', true), limit(25));

  return onSnapshot(
    q,
    (snap) => {
      const list: CloudProxyNode[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          label: String(data.label ?? 'Proxy Node'),
          kind: (data.kind as CloudProxyNodeKind) || 'cors-relay',
          url: String(data.url ?? ''),
          enabled: Boolean(data.enabled),
          priority: Number(data.priority) || 10,
        };
      });
      list.sort((a, b) => a.priority - b.priority);
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function createProxyNodeInCloud(input: {
  label: string;
  kind: CloudProxyNodeKind;
  url: string;
  priority: number;
}): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect Google Admin first to add cloud proxy endpoints.');
  }
  const cleanLabel = input.label.trim().slice(0, 60);
  const cleanUrl = input.url.trim().slice(0, 400);
  if (!cleanLabel || !/^(https?|wss?):\/\/.+/i.test(cleanUrl)) {
    throw new Error('Provide a valid label and http(s):// or ws(s):// endpoint URL.');
  }

  try {
    await addDoc(collection(db, 'proxyNodes'), {
      label: cleanLabel,
      kind: input.kind,
      url: cleanUrl,
      enabled: true,
      priority: Math.max(0, Math.min(1000, Math.round(input.priority))),
      createdBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'proxyNodes');
  }
}

export async function toggleProxyNodeInCloud(node: CloudProxyNode): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect Google Admin first.');
  }
  const ref = doc(db, 'proxyNodes', node.id);
  try {
    await updateDoc(ref, {
      enabled: !node.enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `proxyNodes/${node.id}`);
  }
}

export async function deleteProxyNodeInCloud(nodeId: string): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect Google Admin first.');
  }
  const ref = doc(db, 'proxyNodes', nodeId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `proxyNodes/${nodeId}`);
  }
}

const VALID_CHAT_ROLES = new Set<ChatMessageRole>([
  'member',
  'operator',
  'owner',
  'admin',
  'moderator',
  'vip',
  'supporter',
]);

export function subscribeChatMessages(
  onData: (messages: ChatMessageItem[]) => void,
  onError?: (errMessage: string) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'chatMessages'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );

  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessageItem[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const rawRole = String(data.role ?? 'member') as ChatMessageRole;
          const replyToHandle =
            typeof data.replyToHandle === 'string' && data.replyToHandle.trim()
              ? censorHandle(data.replyToHandle)
              : undefined;
          const replyToText =
            typeof data.replyToText === 'string' && data.replyToText.trim()
              ? censorText(data.replyToText.slice(0, 120))
              : undefined;
          return {
            id: d.id,
            authorUid: String(data.authorUid ?? ''),
            handle: censorHandle(String(data.handle ?? 'Guest')),
            text: censorText(String(data.text ?? '')),
            role: VALID_CHAT_ROLES.has(rawRole) ? rawRole : 'member',
            ...(replyToHandle ? { replyToHandle } : {}),
            ...(replyToText ? { replyToText } : {}),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .reverse();
      onData(msgs);
    },
    (error) => {
      onError?.(mapFirebaseAdminError(error));
    },
  );
}

export async function sendChatMessageToCloud(
  handle: string,
  text: string,
  roleOrIsOperator: boolean | ChatMessageRole,
  replyTo?: { handle: string; text: string } | null,
): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Log in or sign up to post in the live chatroom.');
  }

  const cleanHandle = censorHandle(handle);
  const cleanText = censorText(text.trim().slice(0, 400));
  if (!cleanHandle) {
    throw new Error('Choose a nickname before sending messages.');
  }
  if (!cleanText) {
    throw new Error('Message cannot be empty.');
  }

  const resolvedRole: ChatMessageRole =
    typeof roleOrIsOperator === 'boolean'
      ? roleOrIsOperator
        ? 'operator'
        : 'member'
      : VALID_CHAT_ROLES.has(roleOrIsOperator)
        ? roleOrIsOperator
        : 'member';

  const payload: Record<string, unknown> = {
    authorUid: auth.currentUser.uid,
    handle: cleanHandle,
    text: cleanText,
    role: resolvedRole,
    createdAt: serverTimestamp(),
  };

  if (replyTo?.handle && replyTo?.text) {
    payload.replyToHandle = censorHandle(replyTo.handle).slice(0, 24);
    payload.replyToText = censorText(replyTo.text.slice(0, 120));
  }

  try {
    await addDoc(collection(db, 'chatMessages'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'chatMessages');
  }
}

export async function deleteChatMessageInCloud(messageId: string): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Sign in required to delete messages.');
  }
  try {
    await deleteDoc(doc(db, 'chatMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `chatMessages/${messageId}`);
  }
}

export async function purgeChatMessagesInCloud(messageIds: string[]): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect Google Admin first.');
  }
  if (!messageIds.length) return;
  try {
    const batch = writeBatch(db);
    for (const id of messageIds.slice(0, 50)) {
      batch.delete(doc(db, 'chatMessages', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'chatMessages');
  }
}

export async function upsertUserDirectoryEntry(handleRaw: string): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser || !isFirebaseConfigured()) return;
  const uid = auth.currentUser.uid;
  const handle = censorHandle(handleRaw);
  const ref = doc(db, 'userDirectory', uid);
  try {
    await setDoc(ref, {
      uid,
      handle,
      handleLower: handle.toLowerCase(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if rules haven't been deployed yet on remote project
  }
}

export function subscribeUserDirectory(
  onData: (users: DirectoryUserItem[]) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'userDirectory'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: DirectoryUserItem[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid ?? d.id),
          handle: censorHandle(String(data.handle ?? 'Member')),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export function subscribeDmThreads(
  myUid: string | null,
  onData: (threads: DmThreadItem[]) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !myUid || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'dmThreads'),
    where('participants', 'array-contains', myUid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: DmThreadItem[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          participants: Array.isArray(data.participants)
            ? data.participants.map(String)
            : [],
          uidA: String(data.uidA ?? ''),
          uidB: String(data.uidB ?? ''),
          handleA: censorHandle(String(data.handleA ?? 'Member')),
          handleB: censorHandle(String(data.handleB ?? 'Member')),
          lastMessageText: censorText(String(data.lastMessageText ?? '')),
          lastSenderUid: String(data.lastSenderUid ?? ''),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export function subscribeUserRoles(
  onData: (roles: Record<string, UserRoleItem>) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser || !isFirebaseConfigured()) {
    onData({});
    return () => {};
  }
  const q = query(collection(db, 'userRoles'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, UserRoleItem> = {};
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const rawRole = String(data.role ?? 'member') as UserRoleId;
        const safeRole: UserRoleId = rawRole in USER_ROLE_META ? rawRole : 'member';
        const rawColor = String(
          data.badgeColor ?? USER_ROLE_META[safeRole].defaultColor,
        ) as RoleBadgeColor;
        map[d.id] = {
          uid: String(data.uid ?? d.id),
          role: safeRole,
          customTitle: typeof data.customTitle === 'string' ? data.customTitle.slice(0, 32) : '',
          badgeColor: rawColor,
          updatedBy: String(data.updatedBy ?? ''),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      }
      onData(map);
    },
    () => {
      onData({});
    },
  );
}

export async function setUserRoleInCloud(input: {
  uid: string;
  role: UserRoleId;
  customTitle?: string;
  badgeColor?: RoleBadgeColor;
}): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect your verified Google Admin account first.');
  }
  const cleanUid = input.uid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Provide a valid user UID.');
  }
  const meta = USER_ROLE_META[input.role] || USER_ROLE_META.member;
  const payload = {
    uid: cleanUid,
    role: meta.id,
    customTitle: (input.customTitle || '').trim().slice(0, 32),
    badgeColor: input.badgeColor || meta.defaultColor,
    updatedBy: auth.currentUser.uid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'userRoles', cleanUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userRoles/${cleanUid}`);
  }
}

export async function removeUserRoleInCloud(uid: string): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect your verified Google Admin account first.');
  }
  const cleanUid = uid.trim();
  try {
    await deleteDoc(doc(db, 'userRoles', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `userRoles/${cleanUid}`);
  }
}

export function subscribeAdminOperators(
  onData: (operators: AdminOperatorItem[]) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'admins'),
    (snap) => {
      const list: AdminOperatorItem[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid ?? d.id),
          label: String(data.label ?? 'Operator'),
          addedBy: String(data.addedBy ?? ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function addAdminOperatorInCloud(input: {
  uid: string;
  label: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect your verified Google Admin account first.');
  }
  const cleanUid = input.uid.trim();
  const cleanLabel = input.label.trim().slice(0, 60) || 'Operator';
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Provide a valid Firebase UID.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      label: cleanLabel,
      addedBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminOperatorInCloud(uid: string): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Connect your verified Google Admin account first.');
  }
  const cleanUid = uid.trim();
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${cleanUid}`);
  }
}

export function subscribeDmMessages(
  threadId: string | null,
  myUid: string | null,
  onData: (messages: DmMessageItem[]) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !threadId || !myUid || !isFirebaseConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'dmThreads', threadId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: DmMessageItem[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const replyToHandle =
            typeof data.replyToHandle === 'string' && data.replyToHandle.trim()
              ? censorHandle(data.replyToHandle)
              : undefined;
          const replyToText =
            typeof data.replyToText === 'string' && data.replyToText.trim()
              ? censorText(data.replyToText.slice(0, 120))
              : undefined;
          return {
            id: d.id,
            senderUid: String(data.senderUid ?? ''),
            senderHandle: censorHandle(String(data.senderHandle ?? 'Member')),
            text: censorText(String(data.text ?? '')),
            ...(replyToHandle ? { replyToHandle } : {}),
            ...(replyToText ? { replyToText } : {}),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .reverse();
      onData(msgs);
    },
    () => {
      onData([]);
    },
  );
}

export async function sendDmMessageToCloud(input: {
  myHandle: string;
  targetUid: string;
  targetHandle: string;
  text: string;
  replyTo?: { handle: string; text: string } | null;
}): Promise<string> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Log in or sign up to send direct messages.');
  }
  const myUid = auth.currentUser.uid;
  const targetUid = input.targetUid.trim();
  if (!targetUid || targetUid === myUid) {
    throw new Error('Select another member to message.');
  }

  const cleanText = censorText(input.text.trim().slice(0, 400));
  if (!cleanText) {
    throw new Error('Message cannot be empty.');
  }

  const safeMyHandle = censorHandle(input.myHandle);
  const safeTargetHandle = censorHandle(input.targetHandle);
  const uidA = myUid < targetUid ? myUid : targetUid;
  const uidB = myUid < targetUid ? targetUid : myUid;
  const handleA = uidA === myUid ? safeMyHandle : safeTargetHandle;
  const handleB = uidB === myUid ? safeMyHandle : safeTargetHandle;
  const threadId = buildDmThreadId(myUid, targetUid);
  const threadRef = doc(db, 'dmThreads', threadId);

  let opStage = OperationType.GET;
  try {
    const existingSnap = await getDoc(threadRef);
    if (!existingSnap.exists()) {
      opStage = OperationType.CREATE;
      await setDoc(threadRef, {
        participants: [uidA, uidB],
        uidA,
        uidB,
        handleA,
        handleB,
        lastMessageText: cleanText,
        lastSenderUid: myUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      opStage = OperationType.UPDATE;
      await updateDoc(threadRef, {
        handleA,
        handleB,
        lastMessageText: cleanText,
        lastSenderUid: myUid,
        updatedAt: serverTimestamp(),
      });
    }

    opStage = OperationType.CREATE;
    const msgPayload: Record<string, unknown> = {
      senderUid: myUid,
      senderHandle: safeMyHandle,
      text: cleanText,
      createdAt: serverTimestamp(),
    };
    if (input.replyTo?.handle && input.replyTo?.text) {
      msgPayload.replyToHandle = censorHandle(input.replyTo.handle).slice(0, 24);
      msgPayload.replyToText = censorText(input.replyTo.text.slice(0, 120));
    }

    await addDoc(collection(db, 'dmThreads', threadId, 'messages'), msgPayload);

    return threadId;
  } catch (error) {
    handleFirestoreError(error, opStage, `dmThreads/${threadId}`);
  }
}

export async function deleteDmMessageInCloud(
  threadId: string,
  messageId: string,
): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Sign in required to delete messages.');
  }
  try {
    await deleteDoc(doc(db, 'dmThreads', threadId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dmThreads/${threadId}/messages/${messageId}`);
  }
}

function docToUserCloudSettings(raw: Record<string, unknown>, uid: string): UserCloudSettings {
  const normTheme = normalizeThemeSettings({
    presetId: raw.themePreset,
    mode: raw.themeMode,
    bgColor: raw.bgColor,
    surfaceColor: raw.surfaceColor,
    accentColor: raw.accentColor,
    glassIntensity: raw.glassIntensity,
    smoothTransitions: raw.smoothTransitions,
    visualizerMode: raw.visualizerMode,
    visualizerSensitivity: raw.visualizerSensitivity,
  });

  const engine =
    raw.proxyEngine === 'cors-rewriter' ||
    raw.proxyEngine === 'scramjet' ||
    raw.proxyEngine === 'ultraviolet' ||
    raw.proxyEngine === 'custom'
      ? raw.proxyEngine
      : 'cors-rewriter';

  const searchEngine =
    raw.searchEngine === 'duckduckgo' ||
    raw.searchEngine === 'google' ||
    raw.searchEngine === 'brave'
      ? raw.searchEngine
      : 'duckduckgo';

  return {
    uid,
    themeMode: normTheme.mode,
    themePreset: normTheme.presetId,
    bgColor: normTheme.bgColor,
    surfaceColor: normTheme.surfaceColor,
    accentColor: normTheme.accentColor,
    glassIntensity: normTheme.glassIntensity,
    smoothTransitions: normTheme.smoothTransitions,
    visualizerMode: normTheme.visualizerMode,
    visualizerSensitivity: normTheme.visualizerSensitivity,
    proxyEngine: engine,
    corsRelayUrl: typeof raw.corsRelayUrl === 'string' ? raw.corsRelayUrl.slice(0, 400) : '',
    wispUrl: typeof raw.wispUrl === 'string' ? raw.wispUrl.slice(0, 400) : '',
    customProxyUrl: typeof raw.customProxyUrl === 'string' ? raw.customProxyUrl.slice(0, 400) : '',
    searchEngine,
    tabCloak:
      typeof raw.tabCloak === 'string' && raw.tabCloak.trim()
        ? (raw.tabCloak.slice(0, 24) as PortalSettings['tabCloak'])
        : 'default',
    supabaseAutoSync: Boolean(raw.supabaseAutoSync ?? true),
    updatedAtMs: timestampToMs(raw.updatedAt),
  };
}

export async function saveUserSettingsToCloud(input: {
  theme: ThemeSettings;
  settings: PortalSettings;
  supabaseAutoSync: boolean;
}): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser) {
    throw new Error('Sign in with Google or a chat account to save settings to Firebase.');
  }
  const uid = auth.currentUser.uid;
  const safeTheme = normalizeThemeSettings(input.theme);
  const payload = {
    uid,
    themeMode: safeTheme.mode,
    themePreset: safeTheme.presetId.slice(0, 32),
    bgColor: safeTheme.bgColor,
    surfaceColor: safeTheme.surfaceColor,
    accentColor: safeTheme.accentColor,
    glassIntensity: safeTheme.glassIntensity,
    smoothTransitions: safeTheme.smoothTransitions,
    visualizerMode: safeTheme.visualizerMode,
    visualizerSensitivity: safeTheme.visualizerSensitivity,
    proxyEngine: input.settings.proxyEngine,
    corsRelayUrl: String(input.settings.corsRelayUrl || '').slice(0, 400),
    wispUrl: String(input.settings.wispUrl || '').slice(0, 400),
    customProxyUrl: String(input.settings.customProxyUrl || '').slice(0, 400),
    searchEngine: input.settings.searchEngine,
    tabCloak: String(input.settings.tabCloak || 'default').slice(0, 24),
    supabaseAutoSync: Boolean(input.supabaseAutoSync),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'userSettings', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userSettings/${uid}`);
  }
}

export async function loadUserSettingsFromCloud(): Promise<UserCloudSettings | null> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();
  if (!db || !auth?.currentUser || !isFirebaseConfigured()) {
    return null;
  }
  const uid = auth.currentUser.uid;
  try {
    const snap = await getDoc(doc(db, 'userSettings', uid));
    if (!snap.exists()) return null;
    return docToUserCloudSettings(snap.data() as Record<string, unknown>, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `userSettings/${uid}`);
  }
}

export function subscribeUserSettings(
  uid: string | null,
  onData: (cloudSettings: UserCloudSettings | null) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db || !uid || !isFirebaseConfigured()) {
    return () => {};
  }
  return onSnapshot(
    doc(db, 'userSettings', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(docToUserCloudSettings(snap.data() as Record<string, unknown>, uid));
    },
    () => {
      // non-fatal if not signed in cleanly yet
    },
  );
}

