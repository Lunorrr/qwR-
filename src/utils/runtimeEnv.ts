/**
 * Runtime environment detection for dual-mode (Express backend vs. GitHub Pages / jsDelivr SVG static host).
 */

const DEFAULT_FALLBACK_PORTAL_BASE = 'https://lunorrr.github.io/LUXXXV678';

let cachedBackendState: boolean | null = null;
let cachedBackendFailedAt = 0;
let pendingProbe: Promise<boolean> | null = null;
const NEGATIVE_CACHE_TTL_MS = 8000;

export function isStaticSvgRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as { __LUX_STATIC_RUNTIME__?: boolean }).__LUX_STATIC_RUNTIME__);
}

export function isKnownStaticHostname(hostname?: string, protocol?: string): boolean {
  if (typeof hostname !== 'string' && typeof protocol !== 'string' && isStaticSvgRuntime()) {
    return true;
  }
  const host = (
    hostname ??
    (typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '')
  ).toLowerCase();
  const proto = (
    protocol ??
    (typeof window !== 'undefined' ? window.location.protocol.toLowerCase() : '')
  ).toLowerCase();

  if (proto === 'blob:' || proto === 'data:' || proto === 'file:' || proto === 'about:') {
    return true;
  }
  if (!host) {
    return typeof window !== 'undefined';
  }
  return (
    host === 'github.io' ||
    host.endsWith('.github.io') ||
    host.endsWith('.jsdelivr.net') ||
    host === 'cdn.jsdelivr.net' ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.githack.com') ||
    host.endsWith('.statically.io')
  );
}

/**
 * Resolves a real HTTP(S) origin safe to share or embed in links, avoiding 'null' or 'about:srcdoc'
 * inside luxv2.svg blob/srcdoc frames.
 */
export function resolveSafePortalOrigin(fallbackBase = DEFAULT_FALLBACK_PORTAL_BASE): string {
  if (typeof window !== 'undefined') {
    const svgOrigin = (window as { __LUX_HOST_ORIGIN__?: string }).__LUX_HOST_ORIGIN__;
    if (svgOrigin && /^https?:\/\//i.test(svgOrigin)) {
      return svgOrigin.replace(/\/+$/, '');
    }
    const locOrigin = window.location?.origin || '';
    if (locOrigin && locOrigin !== 'null' && /^https?:\/\//i.test(locOrigin)) {
      return locOrigin.replace(/\/+$/, '');
    }
    const svgHref = (window as { __LUX_HOST_HREF__?: string }).__LUX_HOST_HREF__;
    if (svgHref && /^https?:\/\//i.test(svgHref)) {
      try {
        return new URL(svgHref).origin;
      } catch {
        // ignore
      }
    }
  }
  return fallbackBase.replace(/\/+$/, '');
}

/**
 * Resolves a real HTTP(S) portal entry URL safe for about:blank launching, static link minting,
 * and Google Apps Script embedding even when running inside luxv2.svg.
 */
export function resolveSafePortalHref(fallbackHref = `${DEFAULT_FALLBACK_PORTAL_BASE}/`): string {
  if (typeof window !== 'undefined') {
    const svgHref = (window as { __LUX_HOST_HREF__?: string }).__LUX_HOST_HREF__;
    if (svgHref && /^https?:\/\//i.test(svgHref)) {
      return svgHref;
    }
    const locHref = window.location?.href || '';
    if (locHref && /^https?:\/\//i.test(locHref)) {
      return locHref;
    }
  }
  return fallbackHref;
}

export async function isBackendAvailable(forceRetry = false): Promise<boolean> {
  if (isKnownStaticHostname()) {
    cachedBackendState = false;
    return false;
  }
  if (!forceRetry && cachedBackendState === true) return true;
  if (
    !forceRetry &&
    cachedBackendState === false &&
    Date.now() - cachedBackendFailedAt < NEGATIVE_CACHE_TTL_MS
  ) {
    return false;
  }
  if (pendingProbe) return pendingProbe;

  pendingProbe = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('/api/health', {
        method: 'GET',
        signal: ctrl.signal,
        headers: { Accept: 'application/json' },
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !ct.includes('application/json')) {
        cachedBackendState = false;
        cachedBackendFailedAt = Date.now();
        return false;
      }
      const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      const ok = Boolean(data?.ok);
      cachedBackendState = ok;
      if (!ok) {
        cachedBackendFailedAt = Date.now();
      }
      return ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      pendingProbe = null;
    }
  })();

  return pendingProbe;
}

export function getCachedBackendState(): boolean | null {
  if (isKnownStaticHostname()) return false;
  if (
    cachedBackendState === false &&
    Date.now() - cachedBackendFailedAt >= NEGATIVE_CACHE_TTL_MS
  ) {
    return null;
  }
  return cachedBackendState;
}

export function markBackendUnavailable(): void {
  cachedBackendState = null;
  cachedBackendFailedAt = 0;
}

/**
 * Resolves a media poster/cover URL appropriately for both Express backend and static hosts.
 * On static hosts (GitHub Pages / jsDelivr .svg), never route through /api/media/image.
 */
export function resolveDirectOrProxyImage(
  rawUrl: string,
  title: string,
  useProxy: boolean,
): string {
  const cleanUrl = rawUrl.trim();
  if (!useProxy || isKnownStaticHostname()) {
    return cleanUrl;
  }
  const cleanTitle = title.trim().slice(0, 60);
  if (!cleanUrl) {
    return `/api/media/image?title=${encodeURIComponent(cleanTitle || 'Lux Media')}`;
  }
  return `/api/media/image?url=${encodeURIComponent(cleanUrl)}&title=${encodeURIComponent(cleanTitle || 'Lux Media')}`;
}
