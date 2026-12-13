export type VideoServerKind = 'direct' | 'archive' | 'external';

export interface VideoServerSource {
  id: string;
  label: string;
  host: string;
  kind: VideoServerKind;
  moviePathTemplate?: string;
  tvPathTemplate?: string;
  animePathTemplate?: string;
  note: string;
}

export const DEFAULT_EXTERNAL_SERVER_ID = 'vidzee-peak';

export const VIDEO_EMBED_SERVERS: VideoServerSource[] = [
  {
    id: 'vidzee-peak',
    label: 'VidZee Peak · vidzee.wtf (English)',
    host: 'player.vidzee.wtf',
    kind: 'external',
    moviePathTemplate: 'https://player.vidzee.wtf/embed/movie/{id}?server=peak&lang=en',
    tvPathTemplate: 'https://player.vidzee.wtf/embed/tv/{id}/{s}/{e}?server=peak&lang=en',
    note: 'Default auto-selected English HD mirror via Lux Gateway',
  },
  {
    id: 'vidzee',
    label: 'VidZee Multi · vidzee.wtf (English)',
    host: 'player.vidzee.wtf',
    kind: 'external',
    moviePathTemplate: 'https://player.vidzee.wtf/embed/movie/{id}?lang=en',
    tvPathTemplate: 'https://player.vidzee.wtf/embed/tv/{id}/{s}/{e}?lang=en',
    note: 'Multi-source VidZee mirror forced to English via Lux Gateway',
  },
  {
    id: 'direct',
    label: 'Direct MP4 Stream (English)',
    host: 'lux.stream',
    kind: 'direct',
    note: 'Verified English 1080p/720p native HLS/MP4 player',
  },
  {
    id: 'cinezo-live',
    label: 'Cinezo · cinezo.live (4K)',
    host: 'player.cinezo.live',
    kind: 'external',
    moviePathTemplate: 'https://player.cinezo.live/embed/movie/{id}',
    tvPathTemplate: 'https://player.cinezo.live/embed/tv/{id}/{s}/{e}',
    note: 'Adaptive 4K & multi-caption mirror via Lux Gateway',
  },
  {
    id: 'vidy-st',
    label: 'Vidy · vidy.st',
    host: 'www.vidy.st',
    kind: 'external',
    moviePathTemplate: 'https://www.vidy.st/movie/{id}?color=FFFFFF',
    tvPathTemplate:
      'https://www.vidy.st/tv/{id}/{s}/{e}?nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true&color=FFFFFF',
    note: 'Fast multi-region mirror with episode selector via Lux Gateway',
  },
  {
    id: 'vidsrc-to',
    label: 'VidSrc · vidsrc.to (English)',
    host: 'vidsrc.to',
    kind: 'external',
    moviePathTemplate: 'https://vidsrc.to/embed/movie/{id}?ds_lang=en',
    tvPathTemplate: 'https://vidsrc.to/embed/tv/{id}/{s}/{e}?ds_lang=en',
    note: 'Backup English embed mirror via Lux Gateway',
  },
  {
    id: 'archive',
    label: 'Archive Player',
    host: 'archive.org',
    kind: 'archive',
    note: 'Internet Archive built-in player via Lux Gateway',
  },
];

export function sanitizeExternalMediaId(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

export function isGatewayPath(url?: string | null): boolean {
  return Boolean(url && /^\/gw\/https?\//i.test(url.trim()));
}

export function toLuxGatewayUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (isGatewayPath(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const scheme = parsed.protocol.replace(':', '').toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') return '';
    return `/gw/${scheme}/${parsed.host}${parsed.pathname}${parsed.search}`;
  } catch {
    return '';
  }
}

export function buildServerTargetUrl(options: {
  serverId: string;
  externalId: string;
  mediaType?: 'movie' | 'tv' | 'anime';
  season?: number;
  episode?: number;
  animeAudio?: 'sub' | 'dub';
  proxyThroughLuxGateway?: boolean;
}): { rawUrl: string | null; frameUrl: string | null; server: VideoServerSource } {
  const server =
    VIDEO_EMBED_SERVERS.find((s) => s.id === options.serverId) || VIDEO_EMBED_SERVERS[0];

  if (server.kind !== 'external') {
    return { rawUrl: null, frameUrl: null, server };
  }

  const useGateway = options.proxyThroughLuxGateway !== false;
  const cleanId = sanitizeExternalMediaId(options.externalId);
  if (!cleanId) {
    const baseHome = `https://${server.host.replace(/\/+$/, '')}`;
    const frameUrl = useGateway ? toLuxGatewayUrl(baseHome) : baseHome;
    return { rawUrl: baseHome, frameUrl, server };
  }

  const mediaType = options.mediaType || 'movie';
  const template =
    mediaType === 'anime'
      ? server.animePathTemplate || server.tvPathTemplate || server.moviePathTemplate
      : mediaType === 'tv'
        ? server.tvPathTemplate || server.moviePathTemplate
        : server.moviePathTemplate;

  const sNum = Math.max(1, Math.floor(options.season || 1));
  const eNum = Math.max(1, Math.floor(options.episode || 1));
  const lang = options.animeAudio === 'dub' ? 'dub' : 'sub';

  const rawUrl = (template || `https://${server.host}`)
    .replace('{id}', encodeURIComponent(cleanId))
    .replace('{s}', String(sNum))
    .replace('{e}', String(eNum))
    .replace('{lang}', lang);

  const frameUrl = useGateway ? toLuxGatewayUrl(rawUrl) || rawUrl : rawUrl;

  return { rawUrl, frameUrl, server };
}
