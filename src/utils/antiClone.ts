export type CloneBlockReason = 'saved_file' | 'scraper_snapshot' | 'unauthorized_host';

export interface CloneDetectionInput {
  protocol?: string;
  hostname?: string;
  href?: string;
  userAgent?: string;
  htmlContent?: string;
  hasScraperAttrs?: boolean;
  protectSource?: boolean;
  runtimeSealVerified?: boolean;
}

export interface CloneDetectionResult {
  blocked: boolean;
  reason: CloneBlockReason | null;
  message: string;
}

const SCRAPER_UA_PATTERNS: RegExp[] = [
  /\bhttrack\b/i,
  /\bwebcopier\b/i,
  /\bsitesucker\b/i,
  /\boffline[\s_-]?explorer\b/i,
  /\bteleport[\s_-]?pro\b/i,
  /\bsaveweb2zip\b/i,
  /\bwebzip\b/i,
  /\blwp-mirror\b/i,
  /\bblackwidow\b/i,
  /\bsuperbot\b/i,
  /\bwebsite[\s_-]?extractor\b/i,
  /\bwebsite[\s_-]?downloader\b/i,
  /\bwget\b/i,
];

const SCRAPER_HTML_SIGNATURES: RegExp[] = [
  /Page saved with SingleFile/i,
  /data-single-file/i,
  /single-file-infobar/i,
  /save-page-we/i,
  /Mirrored from /i,
  /Created by HTTrack/i,
  /HTTrack Website Copier/i,
  /Downloaded via SaveWeb2ZIP/i,
  /Copied with WebCopy/i,
];

export function isScraperUserAgent(userAgent: string | undefined | null): boolean {
  const ua = (userAgent || '').trim();
  if (!ua) return false;
  return SCRAPER_UA_PATTERNS.some((pattern) => pattern.test(ua));
}

export function hasScraperDomOrHtmlSignature(htmlContent: string | undefined | null): boolean {
  const html = htmlContent || '';
  if (!html) return false;
  return SCRAPER_HTML_SIGNATURES.some((pattern) => pattern.test(html));
}

export function isAllowedPortalHost(
  hostnameInput: string | undefined | null,
  protocolInput?: string | undefined | null,
): boolean {
  const protocol = (protocolInput || '').trim().toLowerCase();
  if (protocol === 'about:' || protocol === 'blob:' || protocol === 'data:') {
    return true;
  }

  const hostname = (hostnameInput || '').trim().toLowerCase();
  if (!hostname) {
    // Allow about:blank / srcdoc frames whose location hostname is empty
    return protocol !== 'file:';
  }

  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0'
  ) {
    return true;
  }

  if (
    hostname.endsWith('.run.app') ||
    hostname.endsWith('.aistudio.google.com') ||
    hostname.endsWith('.googleusercontent.com') ||
    hostname.endsWith('.web.app') ||
    hostname.endsWith('.firebaseapp.com') ||
    hostname === 'lunorrr.github.io' ||
    hostname === 'cdn.jsdelivr.net' ||
    hostname === 'fastly.jsdelivr.net' ||
    hostname === 'gcore.jsdelivr.net' ||
    hostname === 'cdn.statically.io'
  ) {
    return true;
  }

  return false;
}

export function isAllowedOriginHeader(
  originHeader: string | undefined | null,
  requestHostHeader?: string | undefined | null,
): boolean {
  const origin = (originHeader || '').trim();
  if (!origin || origin === 'null') return true;
  try {
    const parsed = new URL(origin);
    const reqHost = (requestHostHeader || '').trim().toLowerCase();
    if (reqHost && parsed.host.toLowerCase() === reqHost) {
      return true;
    }
    return isAllowedPortalHost(parsed.hostname, parsed.protocol);
  } catch {
    return false;
  }
}

export function detectSavedOrClonedEnvironment(
  input: CloneDetectionInput,
): CloneDetectionResult {
  const protocol = (input.protocol || '').trim().toLowerCase();
  const href = (input.href || '').trim().toLowerCase();
  const hostname = (input.hostname || '').trim().toLowerCase();
  const protectSource = input.protectSource ?? true;

  if (protocol === 'file:' || href.startsWith('file://')) {
    return {
      blocked: true,
      reason: 'saved_file',
      message:
        'Saved local copies (file://) are disabled to protect Lux Unblocker source and services.',
    };
  }

  if (input.hasScraperAttrs || hasScraperDomOrHtmlSignature(input.htmlContent)) {
    return {
      blocked: true,
      reason: 'scraper_snapshot',
      message:
        'Offline site snapshots and scraped HTML mirrors are blocked.',
    };
  }

  if (isScraperUserAgent(input.userAgent)) {
    return {
      blocked: true,
      reason: 'scraper_snapshot',
      message: 'Automated site mirroring tools are blocked.',
    };
  }

  if (
    protectSource &&
    !input.runtimeSealVerified &&
    !isAllowedPortalHost(hostname, protocol)
  ) {
    return {
      blocked: true,
      reason: 'unauthorized_host',
      message:
        'This static copy is not running on an authorized Lux Unblocker host or verified live server.',
    };
  }

  return {
    blocked: false,
    reason: null,
    message: '',
  };
}
