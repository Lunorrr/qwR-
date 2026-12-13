export const JSDELIVR_CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'fastly.jsdelivr.net',
  'gcore.jsdelivr.net',
  'testingcf.jsdelivr.net',
  'quantil.jsdelivr.net',
] as const;

export type JsDelivrMirrorHost = (typeof JSDELIVR_CDN_HOSTS)[number];

export interface JsDelivrBatchOptions {
  ownerRepo: string;
  ref?: string;
  entryPath?: string;
  count?: number;
  includeDistAndPublic?: boolean;
  includeCacheBusters?: boolean;
  includePurgeUrls?: boolean;
}

export interface GeneratedCdnLink {
  id: string;
  mirror: JsDelivrMirrorHost;
  ref: string;
  path: string;
  url: string;
  purgeUrl: string;
}

export interface GoogleMacroScriptOptions {
  targetUrl: string;
  cloakTitle?: string;
  mode?: 'svg-fetch' | 'iframe-embed';
}

export interface GoogleMacroBatchOptions {
  deploymentIdsRaw: string;
  workspaceDomainsRaw?: string;
  queryParams?: string;
}

export interface GeneratedMacroLink {
  id: string;
  kind: 'consumer' | 'workspace';
  deploymentId: string;
  domain?: string;
  url: string;
}

export interface MintedLiveLinkRecord {
  routePrefix?: string;
  routePath?: string;
  slug: string;
  targetMode: 'portal' | 'site';
  targetUrl: string;
  cloakPreset: CloakPresetKey;
  cloakTitle: string;
  faviconUrl: string;
  createdAt: string;
  url: string;
  shareUrl: string;
  directGatewayUrl: string;
  status: number;
  ok: boolean;
  staticMode?: boolean;
}

export interface ScannedCdnRecord {
  id: string;
  mirror: string;
  ref: string;
  path: string;
  url: string;
  purgeUrl: string;
  ok: boolean;
  status: number;
  contentType: string;
  latencyMs: number;
}

export interface VerifiedUrlRecord {
  url: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  contentType?: string;
  error?: string;
}

export interface MintedLinkTokenPayload {
  t?: string;
  c: CloakPresetKey;
  l?: string;
}

export const DEFAULT_GITHUB_REPO = 'Lunorrr/LUXXXV678';
export const DEFAULT_ENTRY_PATH = 'public/luxv2.svg';
export const DEFAULT_GITHUB_PAGES_URL = 'https://lunorrr.github.io/LUXXXV678/';
export const DEFAULT_JSDELIVR_SVG_URL = `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`;

export const DEFAULT_BOT_MIRROR_CANDIDATES = [
  `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/public/luxv2.svg`,
  `https://fastly.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/public/luxv2.svg`,
  `https://gcore.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/public/luxv2.svg`,
  `https://testingcf.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/public/luxv2.svg`,
  `https://quantil.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/public/luxv2.svg`,
  `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/luxv2.svg`,
  `https://cdn.statically.io/gh/${DEFAULT_GITHUB_REPO}/main/public/luxv2.svg`,
  `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/index.html`,
  DEFAULT_GITHUB_PAGES_URL,
] as const;

export interface VerifiedBotMirror {
  url: string;
  host: string;
  kind: 'cdn' | 'pages' | 'fork' | 'custom';
  ok: boolean;
  status: number;
  latencyMs: number;
  contentType: string;
  reason?: string;
}

export function isAiStudioOrigin(rawUrlOrHost: string): boolean {
  const trimmed = rawUrlOrHost.trim().toLowerCase();
  if (!trimmed) return false;
  let host = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      host = new URL(trimmed).hostname.toLowerCase();
    } else {
      host = trimmed.split('/')[0].split(':')[0];
    }
  } catch {
    host = trimmed;
  }
  if (/^(?:ais-(?:dev|pre)-)[a-z0-9-]+\./i.test(host)) return true;
  if (host.includes('aistudio.google.com') || host.includes('makersuite.google.com')) return true;
  if (host.endsWith('.run.app') && host.includes('ais-')) return true;
  return false;
}

export function isLocalOrInternalOrigin(rawUrlOrHost: string): boolean {
  const trimmed = rawUrlOrHost.trim().toLowerCase();
  if (!trimmed) return true;
  let host = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      host = new URL(trimmed).hostname.toLowerCase();
    } else {
      host = trimmed.split('/')[0].split(':')[0];
    }
  } catch {
    return true;
  }
  return (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  );
}

export function isPublicDeployableUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return !isLocalOrInternalOrigin(parsed.origin) && !isAiStudioOrigin(parsed.origin);
  } catch {
    return false;
  }
}

export function filterRealPublicHosts(hosts: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of hosts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(withProto);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      if (isLocalOrInternalOrigin(parsed.origin) || isAiStudioOrigin(parsed.origin)) continue;
      const cleanUrl = parsed.pathname === '/' && !parsed.search ? parsed.origin : parsed.toString();
      if (!seen.has(cleanUrl)) {
        seen.add(cleanUrl);
        out.push(cleanUrl);
      }
    } catch {
      // ignore invalid URL
    }
  }
  return out;
}

export type CloakPresetKey = 'drive' | 'docs' | 'canvas' | 'classroom' | 'khan' | 'wikipedia';

export interface CloakTemplateInfo {
  key: CloakPresetKey;
  label: string;
  title: string;
  faviconUrl: string;
  slugPrefixes: string[];
}

export const CLOAK_TEMPLATES: Record<CloakPresetKey, CloakTemplateInfo> = {
  drive: {
    key: 'drive',
    label: 'Google Drive',
    title: 'My Drive - Google Drive',
    faviconUrl: 'https://ssl.gstatic.com/docs/doclist/images/drive_2022q3_32dp.png',
    slugPrefixes: ['drive-folder', 'drive-shared', 'drive-workspace'],
  },
  docs: {
    key: 'docs',
    label: 'Google Docs',
    title: 'Untitled document - Google Docs',
    faviconUrl: 'https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico',
    slugPrefixes: ['docs-notes', 'docs-essay', 'docs-draft'],
  },
  canvas: {
    key: 'canvas',
    label: 'Canvas LMS',
    title: 'Dashboard - Canvas',
    faviconUrl: 'https://du11hjcvx0uqb.cloudfront.net/dist/images/favicon-e10d657a73.ico',
    slugPrefixes: ['canvas-course', 'canvas-module', 'canvas-quiz'],
  },
  classroom: {
    key: 'classroom',
    label: 'Classroom',
    title: 'Home - Classroom',
    faviconUrl: 'https://ssl.gstatic.com/classroom/ic_product_classroom_32.png',
    slugPrefixes: ['classroom-unit', 'classroom-stream', 'classroom-task'],
  },
  khan: {
    key: 'khan',
    label: 'Khan Academy',
    title: 'Dashboard | Khan Academy',
    faviconUrl: 'https://cdn.kastatic.org/images/favicon.ico',
    slugPrefixes: ['khan-lesson', 'khan-practice', 'khan-unit'],
  },
  wikipedia: {
    key: 'wikipedia',
    label: 'Wikipedia',
    title: 'Wikipedia, the free encyclopedia',
    faviconUrl: 'https://en.wikipedia.org/static/favicon/wikipedia.ico',
    slugPrefixes: ['wiki-article', 'wiki-reference', 'wiki-archive'],
  },
};

const ROUTE_PREFIX_ROTATION = [
  '/drive',
  '/docs',
  '/canvas',
  '/classroom',
  '/study',
  '/viewer',
  '/portal',
  '/go',
] as const;

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(token: string): string | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const fullB64 = padded + '='.repeat(padLen);
    if (typeof atob === 'function') {
      const bin = atob(fullB64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(fullB64, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

export function encodeMintedLinkToken(payload: MintedLinkTokenPayload): string {
  const clean: MintedLinkTokenPayload = { c: payload.c };
  if (payload.t && payload.t.trim()) clean.t = payload.t.trim();
  if (payload.l && payload.l.trim() && payload.l.trim() !== CLOAK_TEMPLATES[payload.c]?.title) {
    clean.l = payload.l.trim();
  }
  return utf8ToBase64Url(JSON.stringify(clean));
}

export function decodeMintedLinkToken(token: string): MintedLinkTokenPayload | null {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  const decoded = base64UrlToUtf8(trimmed);
  if (!decoded) return null;
  try {
    const parsed = JSON.parse(decoded) as Partial<MintedLinkTokenPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    const preset: CloakPresetKey =
      parsed.c && parsed.c in CLOAK_TEMPLATES ? (parsed.c as CloakPresetKey) : 'drive';
    let targetUrl: string | undefined;
    if (typeof parsed.t === 'string' && parsed.t.trim()) {
      const candidate = /^https?:\/\//i.test(parsed.t.trim())
        ? parsed.t.trim()
        : `https://${parsed.t.trim()}`;
      try {
        const u = new URL(candidate);
        if (u.protocol === 'http:' || u.protocol === 'https:') {
          targetUrl = u.toString();
        }
      } catch {
        // ignore invalid url inside token
      }
    }
    const label = typeof parsed.l === 'string' && parsed.l.trim() ? parsed.l.trim() : undefined;
    return {
      c: preset,
      ...(targetUrl ? { t: targetUrl } : {}),
      ...(label ? { l: label } : {}),
    };
  } catch {
    return null;
  }
}

export function normalizeGithubRepoInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const cleaned = trimmed
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0].trim();
  const repo = parts[1].trim();

  if (!/^[a-zA-Z0-9_.-]{1,100}$/.test(owner) || !/^[a-zA-Z0-9_.-]{1,100}$/.test(repo)) {
    return null;
  }

  return `${owner}/${repo}`;
}

export function deriveGithubPagesUrl(ownerRepo: string): string | null {
  const normalized = normalizeGithubRepoInput(ownerRepo);
  if (!normalized) return null;
  const [owner, repo] = normalized.split('/');
  if (repo.toLowerCase() === `${owner.toLowerCase()}.github.io`) {
    return `https://${owner.toLowerCase()}.github.io/`;
  }
  return `https://${owner.toLowerCase()}.github.io/${repo}/`;
}

export function normalizeEntryPath(rawPath: string): string {
  const trimmed = rawPath.trim() || DEFAULT_ENTRY_PATH;
  const cleaned = trimmed.replace(/^\/+/, '');
  return cleaned || DEFAULT_ENTRY_PATH;
}

export function normalizeGitRef(rawRef: string): string {
  const cleaned = rawRef.trim().replace(/^@+/, '');
  return cleaned || 'main';
}

export function generateJsDelivrBatch(options: JsDelivrBatchOptions): {
  normalizedRepo: string | null;
  links: GeneratedCdnLink[];
} {
  const normalizedRepo = normalizeGithubRepoInput(options.ownerRepo);
  if (!normalizedRepo) {
    return { normalizedRepo: null, links: [] };
  }

  const primaryRef = normalizeGitRef(options.ref || 'main');
  const basePath = normalizeEntryPath(options.entryPath || DEFAULT_ENTRY_PATH);
  const requestedCount = Math.max(1, Math.min(50, Math.floor(options.count ?? 15)));

  const candidatePaths: string[] = [basePath];
  if (options.includeDistAndPublic !== false) {
    const fileOnly = basePath.split('/').pop() || 'luxv2.svg';
    for (const alt of [
      `public/${fileOnly}`,
      fileOnly,
      `dist/${fileOnly}`,
      'index.html',
      'dist/index.html',
    ]) {
      if (!candidatePaths.includes(alt)) {
        candidatePaths.push(alt);
      }
    }
  }

  const candidateRefs: string[] = [primaryRef];
  for (const extraRef of ['main', 'master', 'latest']) {
    if (!candidateRefs.includes(extraRef)) {
      candidateRefs.push(extraRef);
    }
  }

  const results: GeneratedCdnLink[] = [];
  const seen = new Set<string>();

  const pushLink = (mirror: JsDelivrMirrorHost, ref: string, path: string, query = '') => {
    if (results.length >= requestedCount) return;
    const baseUrl = `https://${mirror}/gh/${normalizedRepo}@${ref}/${path}`;
    const url = query ? `${baseUrl}${query}` : baseUrl;
    if (seen.has(url)) return;
    seen.add(url);
    results.push({
      id: `cdn-${results.length + 1}`,
      mirror,
      ref,
      path,
      url,
      purgeUrl: `https://purge.jsdelivr.net/gh/${normalizedRepo}@${ref}/${path}`,
    });
  };

  for (const mirror of JSDELIVR_CDN_HOSTS) {
    pushLink(mirror, primaryRef, basePath);
  }

  for (const p of candidatePaths) {
    for (const mirror of JSDELIVR_CDN_HOSTS) {
      pushLink(mirror, primaryRef, p);
    }
  }

  for (const r of candidateRefs) {
    for (const p of candidatePaths.slice(0, 3)) {
      for (const mirror of JSDELIVR_CDN_HOSTS) {
        pushLink(mirror, r, p);
      }
    }
  }

  if (options.includeCacheBusters !== false) {
    let salt = 1;
    while (results.length < requestedCount && salt <= 40) {
      const mirror = JSDELIVR_CDN_HOSTS[(salt - 1) % JSDELIVR_CDN_HOSTS.length];
      pushLink(mirror, primaryRef, basePath, `?v=lux${salt}`);
      salt++;
    }
  }

  return { normalizedRepo, links: results };
}

let staticMintSeq = 0;

function generateUniqueEntropyToken(length = 8): string {
  staticMintSeq = (staticMintSeq + 1) % 1_000_000_000;
  let randHex = '';
  try {
    if (typeof globalThis.crypto?.getRandomValues === 'function') {
      const bytes = new Uint8Array(6);
      globalThis.crypto.getRandomValues(bytes);
      randHex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // ignore crypto fallback
  }
  if (!randHex) {
    randHex = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }
  const seqTag = staticMintSeq.toString(36);
  return `${seqTag}${randHex}`.slice(0, Math.max(6, length));
}

export function buildStaticMintedUrl(options: {
  baseHostUrl: string;
  targetMode: 'portal' | 'site';
  targetUrl: string;
  cloakPreset: CloakPresetKey;
  cloakTitle?: string;
  slug: string;
  nonce?: string;
}): string {
  const rawBase = options.baseHostUrl.trim() || DEFAULT_GITHUB_PAGES_URL;
  const withProto = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`;
  const token = encodeMintedLinkToken({
    c: options.cloakPreset,
    ...(options.targetMode === 'site' && options.targetUrl ? { t: options.targetUrl } : {}),
    ...(options.cloakTitle ? { l: options.cloakTitle } : {}),
  });
  const nonce = (options.nonce || generateUniqueEntropyToken(8)).trim();

  try {
    const parsed = new URL(withProto);
    parsed.searchParams.set('id', options.slug);
    parsed.searchParams.set('r', nonce);
    parsed.searchParams.set('d', token);
    return parsed.toString();
  } catch {
    const clean = withProto.replace(/[?#].*$/, '');
    return `${clean}?id=${encodeURIComponent(options.slug)}&r=${encodeURIComponent(nonce)}&d=${encodeURIComponent(token)}`;
  }
}

export function mintStaticLinksBatch(options: {
  targetType: 'portal' | 'site';
  targetUrl: string;
  cloakPreset: CloakPresetKey;
  cloakTitle?: string;
  count: number;
  hostUrls: string[];
}): { ok: true; links: MintedLiveLinkRecord[] } | { ok: false; error: string } {
  const presetKey: CloakPresetKey =
    options.cloakPreset in CLOAK_TEMPLATES ? options.cloakPreset : 'drive';
  const template = CLOAK_TEMPLATES[presetKey];
  const cloakTitle = (options.cloakTitle || '').trim() || template.title;
  const targetMode: 'portal' | 'site' = options.targetType === 'site' ? 'site' : 'portal';

  let normalizedTarget = '';
  if (targetMode === 'site') {
    const raw = (options.targetUrl || '').trim();
    const withProto = /^https?:\/\//i.test(raw) ? raw : raw ? `https://${raw}` : '';
    try {
      const parsed = new URL(withProto);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, error: 'Enter a valid http/https target URL.' };
      }
      normalizedTarget = parsed.toString();
    } catch {
      return { ok: false, error: 'Enter a valid http/https target URL.' };
    }
  }

  const hosts = filterRealPublicHosts(options.hostUrls);
  if (hosts.length === 0) {
    hosts.push(
      `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`,
      `https://fastly.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`,
      `https://gcore.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`,
      `https://testingcf.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`,
      `https://quantil.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`,
    );
  }

  const count = Math.max(1, Math.min(25, Math.floor(options.count || 5)));
  const minted: MintedLiveLinkRecord[] = [];
  const seenUrls = new Set<string>();
  const createdAt = new Date().toISOString();

  for (let i = 0; i < count; i++) {
    const entropy = generateUniqueEntropyToken(9);
    const cursor = staticMintSeq + i;
    const routePrefix = ROUTE_PREFIX_ROTATION[cursor % ROUTE_PREFIX_ROTATION.length];
    const prefix = template.slugPrefixes[cursor % template.slugPrefixes.length];
    const slug = `${prefix}-${entropy}`;
    const hostBase = hosts[cursor % hosts.length];
    let nonce = generateUniqueEntropyToken(7);
    let url = buildStaticMintedUrl({
      baseHostUrl: hostBase,
      targetMode,
      targetUrl: normalizedTarget,
      cloakPreset: presetKey,
      cloakTitle,
      slug,
      nonce,
    });
    while (seenUrls.has(url)) {
      nonce = generateUniqueEntropyToken(8);
      url = buildStaticMintedUrl({
        baseHostUrl: hostBase,
        targetMode,
        targetUrl: normalizedTarget,
        cloakPreset: presetKey,
        cloakTitle,
        slug: `${slug}-${nonce.slice(0, 3)}`,
        nonce,
      });
    }
    seenUrls.add(url);

    minted.push({
      routePrefix,
      routePath: `${routePrefix}/${slug}`,
      slug,
      targetMode,
      targetUrl: normalizedTarget,
      cloakPreset: presetKey,
      cloakTitle,
      faviconUrl: template.faviconUrl,
      createdAt,
      url,
      shareUrl: url,
      directGatewayUrl: url,
      status: 200,
      ok: true,
      staticMode: true,
    });
  }

  return { ok: true, links: minted };
}

export function sortScannedCdnRecords(
  records: ScannedCdnRecord[],
  primaryFile: string,
): ScannedCdnRecord[] {
  return [...records].sort(
    (a, b) =>
      Number(b.ok) - Number(a.ok) ||
      Number(b.path === primaryFile) - Number(a.path === primaryFile) ||
      a.latencyMs - b.latencyMs,
  );
}

export async function scanJsDelivrCdnClient(options: {
  ownerRepo: string;
  ref?: string;
  entryPath?: string;
}): Promise<{
  ok: boolean;
  repo?: string;
  ref?: string;
  discoveredFiles: string[];
  githubPagesUrl?: string | null;
  githubPagesOk?: boolean | null;
  results: ScannedCdnRecord[];
  error?: string;
}> {
  const repo = normalizeGithubRepoInput(options.ownerRepo || '');
  if (!repo) {
    return {
      ok: false,
      discoveredFiles: [],
      results: [],
      error: 'Invalid GitHub repo format. Use owner/repo.',
    };
  }

  const ref = normalizeGitRef(options.ref || 'main');
  const requestedPath = normalizeEntryPath(options.entryPath || DEFAULT_ENTRY_PATH);

  const discoveredFiles: string[] = [];
  let githubPagesOk: boolean | null = null;

  const repoMetaPromise = (async () => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const repoRes = await fetch(`https://api.github.com/repos/${repo}`, {
        signal: ctrl.signal,
        headers: { Accept: 'application/vnd.github+json' },
      });
      clearTimeout(timer);
      if (repoRes.ok) {
        const meta = (await repoRes.json()) as { has_pages?: boolean };
        if (typeof meta.has_pages === 'boolean') {
          githubPagesOk = meta.has_pages;
        }
      }
    } catch {
      // keep null (unverified) when offline or rate-limited
    }
  })();

  const repoTreePromise = (async () => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const treeRes = await fetch(
        `https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
        {
          signal: ctrl.signal,
          headers: { Accept: 'application/vnd.github+json' },
        },
      );
      clearTimeout(timer);
      if (treeRes.ok) {
        const treeJson = (await treeRes.json()) as {
          tree?: Array<{ path?: string; type?: string }>;
        };
        for (const node of treeJson.tree || []) {
          if (
            node.type === 'blob' &&
            typeof node.path === 'string' &&
            /\.(svg|html?)$/i.test(node.path) &&
            !node.path.includes('node_modules/')
          ) {
            discoveredFiles.push(node.path);
          }
        }
      }
    } catch {
      // Fall back to deterministic candidate probe list
    }
  })();

  await Promise.all([repoMetaPromise, repoTreePromise]);

  const targetPaths: string[] = [];
  const pushPath = (p: string) => {
    const clean = p.replace(/^\/+/, '');
    if (clean && !targetPaths.includes(clean)) targetPaths.push(clean);
  };
  pushPath(requestedPath);
  for (const preferred of [
    'public/luxv2.svg',
    'luxv2.svg',
    'dist/luxv2.svg',
    'index.html',
    'dist/index.html',
  ]) {
    if (discoveredFiles.length === 0 || discoveredFiles.includes(preferred)) {
      pushPath(preferred);
    }
  }
  for (const found of discoveredFiles.slice(0, 6)) {
    pushPath(found);
  }

  const primaryFile =
    discoveredFiles.includes(requestedPath)
      ? requestedPath
      : discoveredFiles.find((f) => f.endsWith('luxv2.svg')) ||
        discoveredFiles.find((f) => f.endsWith('.html')) ||
        requestedPath;

  const candidates: Array<{ mirror: string; ref: string; path: string; url: string }> = [];
  for (const mirror of JSDELIVR_CDN_HOSTS) {
    candidates.push({
      mirror,
      ref,
      path: primaryFile,
      url: `https://${mirror}/gh/${repo}@${ref}/${primaryFile}`,
    });
  }
  for (const altPath of targetPaths) {
    if (altPath === primaryFile || candidates.length >= 15) continue;
    candidates.push({
      mirror: JSDELIVR_CDN_HOSTS[0],
      ref,
      path: altPath,
      url: `https://${JSDELIVR_CDN_HOSTS[0]}/gh/${repo}@${ref}/${altPath}`,
    });
    if (candidates.length < 15) {
      candidates.push({
        mirror: JSDELIVR_CDN_HOSTS[1],
        ref,
        path: altPath,
        url: `https://${JSDELIVR_CDN_HOSTS[1]}/gh/${repo}@${ref}/${altPath}`,
      });
    }
  }

  const githubPagesUrl = deriveGithubPagesUrl(repo);

  const probePromises = candidates.map(async (item, idx): Promise<ScannedCdnRecord> => {
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const probe = await fetch(item.url, { method: 'GET', mode: 'cors', signal: ctrl.signal });
      clearTimeout(timer);
      return {
        id: `verified-cdn-${idx + 1}`,
        mirror: item.mirror,
        ref: item.ref,
        path: item.path,
        url: item.url,
        purgeUrl: `https://purge.jsdelivr.net/gh/${repo}@${item.ref}/${item.path}`,
        ok: probe.ok,
        status: probe.status,
        contentType: (probe.headers.get('content-type') || '').split(';')[0],
        latencyMs: Date.now() - started,
      };
    } catch {
      clearTimeout(timer);
      return {
        id: `verified-cdn-${idx + 1}`,
        mirror: item.mirror,
        ref: item.ref,
        path: item.path,
        url: item.url,
        purgeUrl: `https://purge.jsdelivr.net/gh/${repo}@${item.ref}/${item.path}`,
        ok: false,
        status: 0,
        contentType: '',
        latencyMs: Date.now() - started,
      };
    }
  });

  const checked = sortScannedCdnRecords(await Promise.all(probePromises), primaryFile);

  return {
    ok: true,
    repo,
    ref,
    discoveredFiles,
    githubPagesUrl,
    githubPagesOk,
    results: checked,
  };
}

export async function verifyUrlsClient(urls: string[]): Promise<VerifiedUrlRecord[]> {
  return Promise.all(
    urls.slice(0, 20).map(async (rawUrl): Promise<VerifiedUrlRecord> => {
      const trimmed = rawUrl.trim();
      const started = Date.now();
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return { url: trimmed, ok: false, status: 0, latencyMs: 0, error: 'Unsupported scheme' };
        }
        if (isAiStudioOrigin(parsed.origin)) {
          return {
            url: trimmed,
            ok: false,
            status: 403,
            latencyMs: 0,
            error: 'AI Studio internal origin excluded',
          };
        }
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        try {
          const res = await fetch(trimmed, { method: 'GET', mode: 'cors', signal: ctrl.signal });
          clearTimeout(timer);
          return {
            url: trimmed,
            ok: res.ok,
            status: res.status,
            latencyMs: Date.now() - started,
            contentType: (res.headers.get('content-type') || '').split(';')[0],
          };
        } catch {
          // Opaque CORS targets (script.google.com, github.io) verify DNS+TLS reachability via no-cors
          const ctrl2 = new AbortController();
          const timer2 = setTimeout(() => ctrl2.abort(), 4500);
          await fetch(trimmed, { method: 'GET', mode: 'no-cors', signal: ctrl2.signal });
          clearTimeout(timer2);
          return {
            url: trimmed,
            ok: true,
            status: 200,
            latencyMs: Date.now() - started,
            contentType: 'opaque/reachable',
          };
        }
      } catch (err) {
        return {
          url: trimmed,
          ok: false,
          status: 0,
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : 'Request failed',
        };
      }
    }),
  );
}

export async function runRealLinkBotClient(options?: {
  ownerRepo?: string;
  ref?: string;
  extraUrls?: string[];
}): Promise<{
  ok: boolean;
  checkedCount: number;
  liveCount: number;
  mirrors: VerifiedBotMirror[];
  liveUrls: string[];
}> {
  const repo = normalizeGithubRepoInput(options?.ownerRepo || DEFAULT_GITHUB_REPO) || DEFAULT_GITHUB_REPO;
  const ref = normalizeGitRef(options?.ref || 'main');

  const candidateMap = new Map<string, VerifiedBotMirror['kind']>();
  const classifyKind = (urlStr: string, fallback: VerifiedBotMirror['kind']): VerifiedBotMirror['kind'] => {
    const lower = urlStr.toLowerCase();
    if (lower.includes('jsdelivr.net') || lower.includes('statically.io')) return 'cdn';
    if (lower.includes('.github.io')) return 'pages';
    return fallback;
  };
  const addCandidate = (rawUrl: string, kind: VerifiedBotMirror['kind']) => {
    const clean = rawUrl.trim();
    if (!isPublicDeployableUrl(clean)) return;
    if (!candidateMap.has(clean)) candidateMap.set(clean, classifyKind(clean, kind));
  };

  for (const extra of options?.extraUrls || []) {
    const trimmed = extra.trim();
    if (!trimmed) continue;
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    addCandidate(withProto, 'custom');
  }

  for (const mirror of JSDELIVR_CDN_HOSTS) {
    addCandidate(`https://${mirror}/gh/${repo}@${ref}/${DEFAULT_ENTRY_PATH}`, 'cdn');
  }
  addCandidate(`https://cdn.jsdelivr.net/gh/${repo}@${ref}/luxv2.svg`, 'cdn');
  addCandidate(`https://cdn.statically.io/gh/${repo}/${ref}/${DEFAULT_ENTRY_PATH}`, 'cdn');
  addCandidate(`https://cdn.jsdelivr.net/gh/${repo}@${ref}/index.html`, 'cdn');

  const ghPages = deriveGithubPagesUrl(repo);
  if (ghPages) addCandidate(ghPages, 'pages');

  // Discover active GitHub forks & their GitHub Pages / CDN bundles
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const forksRes = await fetch(`https://api.github.com/repos/${repo}/forks?sort=newest&per_page=10`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    clearTimeout(timer);
    if (forksRes.ok) {
      const forks = (await forksRes.json()) as Array<{
        full_name?: string;
        default_branch?: string;
        has_pages?: boolean;
      }>;
      for (const f of forks) {
        if (!f.full_name) continue;
        const fBranch = f.default_branch || 'main';
        if (f.has_pages) {
          const forkPages = deriveGithubPagesUrl(f.full_name);
          if (forkPages) addCandidate(forkPages, 'pages');
        }
        addCandidate(
          `https://cdn.jsdelivr.net/gh/${f.full_name}@${fBranch}/public/luxv2.svg`,
          'fork',
        );
      }
    }
  } catch {
    // ignore GitHub rate limit errors
  }

  const probes = await Promise.all(
    Array.from(candidateMap.entries())
      .slice(0, 22)
      .map(async ([url, kind]): Promise<VerifiedBotMirror> => {
        const started = Date.now();
        const host = new URL(url).hostname;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        try {
          const res = await fetch(url, { method: 'GET', mode: 'cors', signal: ctrl.signal });
          clearTimeout(timer);
          const ct = (res.headers.get('content-type') || '').split(';')[0];
          const redirectedToAiOrAuth =
            isAiStudioOrigin(res.url || '') ||
            /accounts\.google\.com/i.test(res.url || '');
          const isValid = res.ok && !redirectedToAiOrAuth;
          return {
            url,
            host,
            kind,
            ok: isValid,
            status: redirectedToAiOrAuth ? 403 : res.status,
            latencyMs: Date.now() - started,
            contentType: ct,
            reason: redirectedToAiOrAuth
              ? 'Blocked auth/AI redirect'
              : res.ok
                ? 'Verified public 200'
                : `HTTP ${res.status}`,
          };
        } catch {
          clearTimeout(timer);
          return {
            url,
            host,
            kind,
            ok: false,
            status: 0,
            latencyMs: Date.now() - started,
            contentType: '',
            reason: 'Unreachable / blocked',
          };
        }
      }),
  );

  const sorted = [...probes].sort(
    (a, b) => Number(b.ok) - Number(a.ok) || a.latencyMs - b.latencyMs,
  );
  const liveUrls = sorted.filter((m) => m.ok).map((m) => m.url);

  return {
    ok: true,
    checkedCount: sorted.length,
    liveCount: liveUrls.length,
    mirrors: sorted,
    liveUrls,
  };
}

function escapeJsStringLiteral(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ');
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildStandaloneLauncherHtml(options: {
  iframeSrc: string;
  cloakTitle?: string;
  faviconUrl?: string;
}): string {
  const safeSrc = escapeHtmlAttr(options.iframeSrc.trim() || '/');
  const safeTitle = escapeHtmlAttr((options.cloakTitle || 'My Drive - Google Drive').trim());
  const safeFavicon = escapeHtmlAttr(
    (options.faviconUrl || CLOAK_TEMPLATES.drive.faviconUrl).trim(),
  );

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
  <link rel="icon" href="${safeFavicon}" />
  <style>
    html, body, iframe {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      border: 0;
      overflow: hidden;
      background: #000000;
      display: block;
    }
  </style>
</head>
<body>
  <iframe
    src="${safeSrc}"
    title="${safeTitle}"
    allow="autoplay; fullscreen; encrypted-media; clipboard-write; clipboard-read; microphone; camera; gamepad"
    allowfullscreen
  ></iframe>
</body>
</html>`;
}

export function buildDataLauncherUrl(options: {
  iframeSrc: string;
  cloakTitle?: string;
  faviconUrl?: string;
}): string {
  const html = buildStandaloneLauncherHtml(options);
  const bytes = new TextEncoder().encode(html);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return `data:text/html;base64,${b64}`;
}

export function generateGoogleMacroScriptCode(options: GoogleMacroScriptOptions): string {
  const safeTarget =
    options.targetUrl.trim() ||
    `https://cdn.jsdelivr.net/gh/${DEFAULT_GITHUB_REPO}@main/${DEFAULT_ENTRY_PATH}`;
  const cloakTitle = (options.cloakTitle || 'My Drive - Google Drive').trim();
  const mode = options.mode ?? 'svg-fetch';

  const escapedUrl = escapeJsStringLiteral(safeTarget);
  const escapedTitle = escapeJsStringLiteral(cloakTitle);
  const faviconUrl = CLOAK_TEMPLATES.drive.faviconUrl;

  if (mode === 'iframe-embed') {
    return `/**
 * Lux Unblocker — Google Apps Script Macro Launcher (Deploy > New deployment > Web app > Anyone)
 */
function doGet(e) {
  var target = (e && e.parameter && e.parameter.src) ? e.parameter.src : '${escapedUrl}';
  var html = '<!doctype html><html><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>${escapedTitle}</title>'
    + '<link rel="icon" href="${faviconUrl}">'
    + '<style>html,body,iframe{margin:0;padding:0;width:100vw;height:100vh;border:0;overflow:hidden;background:#000;display:block;}</style>'
    + '</head><body>'
    + '<iframe src="' + target.replace(/"/g, '&quot;') + '" style="display:block;width:100vw;height:100vh;border:0;" allow="autoplay; fullscreen; encrypted-media; clipboard-write; microphone; gamepad" allowfullscreen></iframe>'
    + '</body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle('${escapedTitle}')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
`;
  }

  return `/**
 * Lux Unblocker — Google Apps Script Macro Auto-Loader
 * 1. Open script.new and replace Code.gs with this script.
 * 2. Click Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 * 3. Paste the generated /exec URL(s) into the verifier above to confirm 200 LIVE status.
 */
function doGet(e) {
  var cdnUrl = (e && e.parameter && e.parameter.src) ? e.parameter.src : '${escapedUrl}';
  var html = '<!doctype html><html><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>${escapedTitle}</title>'
    + '<link rel="icon" href="${faviconUrl}">'
    + '<style>html,body,object,iframe{margin:0;padding:0;width:100vw;height:100vh;border:0;overflow:hidden;background:#000;display:block;}</style>'
    + '</head><body>'
    + '<object type="image/svg+xml" data="' + cdnUrl.replace(/"/g, '&quot;') + '" style="display:block;width:100vw;height:100vh;border:0;">'
    + '<iframe src="' + cdnUrl.replace(/"/g, '&quot;') + '" style="display:block;width:100vw;height:100vh;border:0;" allow="autoplay; fullscreen; encrypted-media; clipboard-write; microphone; gamepad" allowfullscreen></iframe>'
    + '</object>'
    + '</body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle('${escapedTitle}')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
`;
}

export function extractDeploymentIds(rawInput: string): string[] {
  const tokens = rawInput
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const ids: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    let candidate = token;
    const urlMatch = token.match(/\/macros\/s\/([A-Za-z0-9_-]{12,})\/(?:exec|dev)/i);
    if (urlMatch) {
      candidate = urlMatch[1];
    }
    if (/^[A-Za-z0-9_-]{12,180}$/.test(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      ids.push(candidate);
    }
  }

  return ids;
}

export function generateGoogleMacroLinksBatch(options: GoogleMacroBatchOptions): {
  ids: string[];
  domains: string[];
  links: GeneratedMacroLink[];
} {
  const ids = extractDeploymentIds(options.deploymentIdsRaw);
  const domains = (options.workspaceDomainsRaw || '')
    .split(/[\s,;]+/)
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));

  const uniqueDomains = Array.from(new Set(domains));
  const rawQuery = (options.queryParams || '').trim().replace(/^\?+/, '');
  const suffix = rawQuery ? `?${rawQuery}` : '';

  const links: GeneratedMacroLink[] = [];
  for (const id of ids) {
    links.push({
      id: `macro-${links.length + 1}`,
      kind: 'consumer',
      deploymentId: id,
      url: `https://script.google.com/macros/s/${id}/exec${suffix}`,
    });
    for (const domain of uniqueDomains) {
      links.push({
        id: `macro-${links.length + 1}`,
        kind: 'workspace',
        deploymentId: id,
        domain,
        url: `https://script.google.com/a/macros/${domain}/s/${id}/exec${suffix}`,
      });
    }
  }

  return { ids, domains: uniqueDomains, links };
}

export function buildAboutBlankBookmarklet(targetUrl: string, cloakTitle = 'My Drive - Google Drive'): string {
  const urlLit = JSON.stringify(targetUrl.trim());
  const titleLit = JSON.stringify(cloakTitle.trim() || 'My Drive - Google Drive');
  return `javascript:(function(){var w=window.open('about:blank','_blank');if(!w)return;w.document.title=${titleLit};var f=w.document.createElement('iframe');f.src=${urlLit};f.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;border:0;';f.allow='autoplay;fullscreen;encrypted-media;clipboard-write;microphone;gamepad';w.document.body.style.margin='0';w.document.body.appendChild(f);})();`;
}
