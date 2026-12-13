import { deleteApp, initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import defaultAppletConfig from '../firebase-applet-config.json';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const FIREBASE_OVERRIDE_STORAGE_KEY = 'lux_firebase_config_override_v1';

export const DEFAULT_FIREBASE_CONFIG: FirebaseAppletConfig =
  defaultAppletConfig as FirebaseAppletConfig;

export function normalizeFirebaseConfig(
  raw: Partial<FirebaseAppletConfig> | null | undefined,
): FirebaseAppletConfig {
  return {
    apiKey: String(raw?.apiKey ?? '').trim(),
    authDomain: String(raw?.authDomain ?? '').trim(),
    projectId: String(raw?.projectId ?? '').trim(),
    storageBucket: String(raw?.storageBucket ?? '').trim(),
    messagingSenderId: String(raw?.messagingSenderId ?? '').trim(),
    appId: String(raw?.appId ?? '').trim(),
    firestoreDatabaseId: String(raw?.firestoreDatabaseId ?? '').trim(),
  };
}

export function readFirebaseConfigOverride(): FirebaseAppletConfig | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(FIREBASE_OVERRIDE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = normalizeFirebaseConfig(JSON.parse(raw) as Partial<FirebaseAppletConfig>);
    if (!isFirebaseConfigured(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getActiveFirebaseConfig(): FirebaseAppletConfig {
  return readFirebaseConfigOverride() ?? DEFAULT_FIREBASE_CONFIG;
}

export function isUsingCustomFirebaseConfig(): boolean {
  return readFirebaseConfigOverride() !== null;
}

export function isFirebaseConfigured(
  cfg: FirebaseAppletConfig = getActiveFirebaseConfig(),
): boolean {
  return Boolean(
    cfg &&
      cfg.apiKey &&
      cfg.projectId &&
      cfg.appId &&
      !cfg.projectId.includes('placeholder') &&
      !cfg.apiKey.includes('YOUR_'),
  );
}

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;
let currentConfig: FirebaseAppletConfig = getActiveFirebaseConfig();

function initFirebaseSingletons(cfg: FirebaseAppletConfig, useNamedApp = false): void {
  currentConfig = cfg;
  if (!isFirebaseConfigured(cfg)) {
    appInstance = null;
    dbInstance = null;
    authInstance = null;
    googleProviderInstance = null;
    return;
  }

  const firebaseOptions = {
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    storageBucket: cfg.storageBucket || undefined,
    messagingSenderId: cfg.messagingSenderId || undefined,
    appId: cfg.appId,
  };

  if (useNamedApp) {
    const appName = `lux-custom-${Date.now()}`;
    appInstance = initializeApp(firebaseOptions, appName);
  } else {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseOptions);
  }

  dbInstance = cfg.firestoreDatabaseId
    ? getFirestore(appInstance, cfg.firestoreDatabaseId)
    : getFirestore(appInstance);
  authInstance = getAuth(appInstance);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
}

initFirebaseSingletons(currentConfig, false);

export async function reinitializeFirebaseServices(
  nextCfg: FirebaseAppletConfig,
): Promise<FirebaseAppletConfig> {
  const clean = normalizeFirebaseConfig(nextCfg);
  if (!isFirebaseConfigured(clean)) {
    throw new Error('Provide valid Firebase API Key, Project ID, Auth Domain, and App ID.');
  }

  const prevApps = getApps().filter((a) => a.name.startsWith('lux-custom-'));
  for (const prev of prevApps) {
    try {
      await deleteApp(prev);
    } catch {
      // ignore cleanup failures
    }
  }

  initFirebaseSingletons(clean, true);
  firebaseApp = appInstance;
  db = dbInstance;
  auth = authInstance;
  googleProvider = googleProviderInstance;
  activeFirebaseConfig = clean;

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lux-firebase-config-changed'));
  }
  return clean;
}

export async function saveFirebaseConfigOverride(
  nextCfg: FirebaseAppletConfig,
): Promise<FirebaseAppletConfig> {
  const clean = await reinitializeFirebaseServices(nextCfg);
  try {
    localStorage.setItem(FIREBASE_OVERRIDE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export async function clearFirebaseConfigOverride(): Promise<FirebaseAppletConfig> {
  try {
    localStorage.removeItem(FIREBASE_OVERRIDE_STORAGE_KEY);
  } catch {
    // ignore
  }
  return reinitializeFirebaseServices(DEFAULT_FIREBASE_CONFIG);
}

export let firebaseApp: FirebaseApp | null = appInstance;
export let db: Firestore | null = dbInstance;
export let auth: Auth | null = authInstance;
export let googleProvider: GoogleAuthProvider | null = googleProviderInstance;
export let activeFirebaseConfig: FirebaseAppletConfig = currentConfig;

export function getFirebaseDb(): Firestore | null {
  return dbInstance;
}

export function getFirebaseAuth(): Auth | null {
  return authInstance;
}

export function getGoogleProvider(): GoogleAuthProvider | null {
  return googleProviderInstance;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = authInstance?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!dbInstance) {
    return { ok: false, reason: 'Firebase configuration missing.' };
  }
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      return {
        ok: false,
        reason: 'Firestore client is offline. Check projectId / databaseId or network.',
      };
    }
    // Permission error or missing test doc still confirms server reachability
    return { ok: true };
  }
}
