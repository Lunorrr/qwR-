import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  CLOAK_TEMPLATES,
  DEFAULT_BOT_MIRROR_CANDIDATES,
  DEFAULT_ENTRY_PATH,
  DEFAULT_GITHUB_PAGES_URL,
  DEFAULT_GITHUB_REPO,
  DEFAULT_JSDELIVR_SVG_URL,
  buildAboutBlankBookmarklet,
  buildDataLauncherUrl,
  buildStandaloneLauncherHtml,
  filterRealPublicHosts,
  generateGoogleMacroLinksBatch,
  generateGoogleMacroScriptCode,
  isAiStudioOrigin,
  isLocalOrInternalOrigin,
  mintStaticLinksBatch,
  runRealLinkBotClient,
  scanJsDelivrCdnClient,
  verifyUrlsClient,
  type CloakPresetKey,
  type MintedLiveLinkRecord,
  type ScannedCdnRecord,
  type VerifiedBotMirror,
  type VerifiedUrlRecord,
} from '../utils/linkGenerator';
import { launchInAboutBlank } from '../utils/proxyEngine';
import {
  isBackendAvailable,
  resolveSafePortalHref,
  resolveSafePortalOrigin,
} from '../utils/runtimeEnv';

type LinkgenPanelMode = 'live' | 'cdn' | 'macro';

const MINTED_STORAGE_KEY = 'lux_linkgen_minted_v1';
const LIVE_COUNT_PRESETS = [1, 5, 10, 20] as const;

const QUICK_TARGET_PRESETS = [
  { id: 'portal', label: 'Full Lux Portal', targetType: 'portal' as const, url: '' },
  { id: 'discord', label: 'Discord', targetType: 'site' as const, url: 'https://discord.com/app' },
  { id: 'youtube', label: 'YouTube', targetType: 'site' as const, url: 'https://www.youtube.com' },
  { id: 'tiktok', label: 'TikTok', targetType: 'site' as const, url: 'https://www.tiktok.com' },
  { id: 'spotify', label: 'Spotify', targetType: 'site' as const, url: 'https://open.spotify.com' },
  { id: 'xbox', label: 'Xbox Cloud', targetType: 'site' as const, url: 'https://www.xbox.com/play' },
  { id: 'geforce', label: 'GeForce NOW', targetType: 'site' as const, url: 'https://play.geforcenow.com' },
  { id: 'google', label: 'Google', targetType: 'site' as const, url: 'https://www.google.com' },
] as const;

const DEFAULT_STATICALLY_SVG_URL =
  'https://cdn.statically.io/gh/Lunorrr/LUXXXV678/main/public/luxv2.svg';

function readStoredMintedLinks(): MintedLiveLinkRecord[] {
  try {
    const raw = localStorage.getItem(MINTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as MintedLiveLinkRecord[]).filter(
      (item) =>
        item &&
        typeof item.url === 'string' &&
        !isAiStudioOrigin(item.url) &&
        !isLocalOrInternalOrigin(item.url),
    );
  } catch {
    return [];
  }
}

function saveStoredMintedLinks(links: MintedLiveLinkRecord[]): void {
  try {
    localStorage.setItem(MINTED_STORAGE_KEY, JSON.stringify(links.slice(0, 120)));
  } catch {
    // ignore storage quota errors
  }
}

export function LinkgenView() {
  const [panelMode, setPanelMode] = useState<LinkgenPanelMode>('live');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);

  // Panel 1: Instant Live Minted Links (dual-mode: Express routes OR static/CDN ?d= links)
  const [targetType, setTargetType] = useState<'portal' | 'site'>('portal');
  const [siteTargetUrl, setSiteTargetUrl] = useState('https://discord.com/app');
  const [cloakPreset, setCloakPreset] = useState<CloakPresetKey>('drive');
  const [mintCount, setMintCount] = useState<number>(5);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);
  const [mintedLinks, setMintedLinks] = useState<MintedLiveLinkRecord[]>(() =>
    readStoredMintedLinks(),
  );
  const [customDomainsRaw, setCustomDomainsRaw] = useState<string>('');
  const [botRunning, setBotRunning] = useState(false);
  const [botMirrors, setBotMirrors] = useState<VerifiedBotMirror[]>([]);
  const [botLastRunAt, setBotLastRunAt] = useState<string | null>(null);

  // Panel 2: Real GitHub + jsDelivr Live Scanner (server OR client CORS fallback)
  const [repoInput, setRepoInput] = useState(DEFAULT_GITHUB_REPO);
  const [branchRef, setBranchRef] = useState('main');
  const [entryPath, setEntryPath] = useState(DEFAULT_ENTRY_PATH);
  const [scanningCdn, setScanningCdn] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [discoveredFiles, setDiscoveredFiles] = useState<string[]>([]);
  const [scannedCdnLinks, setScannedCdnLinks] = useState<ScannedCdnRecord[]>([]);
  const [githubPagesStatus, setGithubPagesStatus] = useState<{
    url: string;
    ok: boolean | null;
  } | null>(null);
  const [purgingId, setPurgingId] = useState<string | null>(null);
  const [purgedIds, setPurgedIds] = useState<Record<string, boolean>>({});
  const [cdnHasScanned, setCdnHasScanned] = useState(false);

  // Panel 3: Google Apps Script Macro + Live HTTP Verifier
  const [macroMode, setMacroMode] = useState<'svg-fetch' | 'iframe-embed'>('iframe-embed');
  const [macroCloakTitle, setMacroCloakTitle] = useState('My Drive - Google Drive');
  const [selectedTargetUrl, setSelectedTargetUrl] = useState('');
  const [deploymentIdsRaw, setDeploymentIdsRaw] = useState('');
  const [workspaceDomainsRaw, setWorkspaceDomainsRaw] = useState('');
  const [macroQueryParams, setMacroQueryParams] = useState('');
  const [verifyingMacros, setVerifyingMacros] = useState(false);
  const [macroVerifyMap, setMacroVerifyMap] = useState<Record<string, VerifiedUrlRecord>>({});

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const safeCurrentPortalHref = useMemo(() => resolveSafePortalHref(), []);
  const safeCurrentOrigin = useMemo(() => resolveSafePortalOrigin(), []);
  const currentHostIsPublic = useMemo(
    () =>
      Boolean(safeCurrentOrigin) &&
      !isAiStudioOrigin(safeCurrentOrigin) &&
      !isLocalOrInternalOrigin(safeCurrentOrigin),
    [safeCurrentOrigin],
  );
  const fallbackPublicHost = useMemo(
    () => (currentHostIsPublic ? safeCurrentPortalHref : DEFAULT_JSDELIVR_SVG_URL),
    [currentHostIsPublic, safeCurrentPortalHref],
  );

  useEffect(() => {
    saveStoredMintedLinks(mintedLinks);
  }, [mintedLinks]);

  const appendHostToDomains = (hostUrl: string) => {
    const cleanList = filterRealPublicHosts([hostUrl]);
    if (cleanList.length === 0) return;
    const clean = cleanList[0];
    setCustomDomainsRaw((prev) => {
      const lines = filterRealPublicHosts(
        prev
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      );
      if (lines.includes(clean)) return lines.join('\n');
      return [...lines, clean].join('\n');
    });
  };

  const runRealLinkBot = useCallback(
    async (applyToHosts = true, overrideExtraHosts?: string[]) => {
      setBotRunning(true);
      try {
        const extraFromField =
          overrideExtraHosts ??
          filterRealPublicHosts(
            customDomainsRaw
              .split(/[\n,;]+/)
              .map((s) => s.trim())
              .filter(Boolean),
          );

        const hasBackend = await isBackendAvailable();
        if (hasBackend) {
          try {
            const res = await fetch('/api/linkgen/bot-scan', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ownerRepo: repoInput,
                ref: branchRef,
                extraUrls: extraFromField,
              }),
            });
            const data = (await res.json()) as {
              ok?: boolean;
              mirrors?: VerifiedBotMirror[];
              liveUrls?: string[];
            };
            if (res.ok && data.ok && Array.isArray(data.mirrors)) {
              setBotMirrors(data.mirrors);
              setBotLastRunAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
              const verifiedHosts = filterRealPublicHosts(data.liveUrls || []);
              if (applyToHosts && verifiedHosts.length > 0) {
                setCustomDomainsRaw(verifiedHosts.join('\n'));
              }
              return verifiedHosts;
            }
          } catch {
            // fall through to client-side discovery bot
          }
        }

        const clientBot = await runRealLinkBotClient({
          ownerRepo: repoInput,
          ref: branchRef,
          extraUrls: extraFromField,
        });
        setBotMirrors(clientBot.mirrors);
        setBotLastRunAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
        const verifiedHosts = filterRealPublicHosts(clientBot.liveUrls);
        if (applyToHosts && verifiedHosts.length > 0) {
          setCustomDomainsRaw(verifiedHosts.join('\n'));
        }
        return verifiedHosts;
      } finally {
        setBotRunning(false);
      }
    },
    [repoInput, branchRef, customDomainsRaw],
  );

  const loadMintedMeta = useCallback(async () => {
    const hasBackend = await isBackendAvailable();
    setBackendOnline(hasBackend);

    if (!hasBackend) {
      const defaults: string[] = [];
      if (currentHostIsPublic) {
        defaults.push(safeCurrentPortalHref);
      }
      for (const preset of DEFAULT_BOT_MIRROR_CANDIDATES) {
        if (!preset.includes('github.io')) defaults.push(preset);
      }
      setCustomDomainsRaw((prev) => {
        const cleaned = filterRealPublicHosts(
          prev
            .split(/[\n,;]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
        return (cleaned.length > 0 ? cleaned : defaults.slice(0, 6)).join('\n');
      });
      void runRealLinkBot(true, currentHostIsPublic ? [safeCurrentPortalHref] : []);
      return;
    }

    try {
      const res = await fetch('/api/linkgen/meta');
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        verifiedPublicHosts?: string[];
        links?: MintedLiveLinkRecord[];
      };

      const cleanHosts = filterRealPublicHosts(
        Array.isArray(data.verifiedPublicHosts) && data.verifiedPublicHosts.length > 0
          ? data.verifiedPublicHosts
          : [...DEFAULT_BOT_MIRROR_CANDIDATES],
      );

      setCustomDomainsRaw((prev) => {
        const cleanedPrev = filterRealPublicHosts(
          prev
            .split(/[\n,;]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
        return (cleanedPrev.length > 0 ? cleanedPrev : cleanHosts).join('\n');
      });

      if (Array.isArray(data.links) && data.links.length > 0) {
        setMintedLinks(
          data.links.filter(
            (item) =>
              item &&
              typeof item.url === 'string' &&
              !isAiStudioOrigin(item.url) &&
              !isLocalOrInternalOrigin(item.url),
          ),
        );
      }
      void runRealLinkBot(false, cleanHosts);
    } catch {
      // keep locally cached links on initial meta failure
    }
  }, [currentHostIsPublic, safeCurrentPortalHref, runRealLinkBot]);

  useEffect(() => {
    void loadMintedMeta();
  }, [loadMintedMeta]);

  const handleScanCdn = useCallback(
    async (overridePath?: string) => {
      setScanningCdn(true);
      setScanError(null);
      const targetPath = overridePath ?? entryPath;

      try {
        const hasBackend = await isBackendAvailable();
        if (hasBackend) {
          try {
            const res = await fetch('/api/linkgen/scan-cdn', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ownerRepo: repoInput,
                ref: branchRef,
                entryPath: targetPath,
              }),
            });
            const data = (await res.json()) as {
              ok?: boolean;
              error?: string;
              discoveredFiles?: string[];
              githubPagesUrl?: string | null;
              githubPagesOk?: boolean;
              results?: ScannedCdnRecord[];
            };
            if (res.ok && data.ok) {
              setDiscoveredFiles(data.discoveredFiles || []);
              setScannedCdnLinks(data.results || []);
              setGithubPagesStatus(
                data.githubPagesUrl
                  ? {
                      url: data.githubPagesUrl,
                      ok: typeof data.githubPagesOk === 'boolean' ? data.githubPagesOk : null,
                    }
                  : null,
              );
              setCdnHasScanned(true);
              return;
            }
            if (res.status === 400 && data.error) {
              setScanError(data.error);
              setScannedCdnLinks([]);
              return;
            }
          } catch {
            // fall through to browser client scanner
          }
        }

        const clientRes = await scanJsDelivrCdnClient({
          ownerRepo: repoInput,
          ref: branchRef,
          entryPath: targetPath,
        });
        if (!clientRes.ok) {
          setScanError(clientRes.error || 'Could not scan repository.');
          setScannedCdnLinks([]);
        } else {
          setDiscoveredFiles(clientRes.discoveredFiles);
          setScannedCdnLinks(clientRes.results);
          setGithubPagesStatus(
            clientRes.githubPagesUrl
              ? {
                  url: clientRes.githubPagesUrl,
                  ok: typeof clientRes.githubPagesOk === 'boolean' ? clientRes.githubPagesOk : null,
                }
              : null,
          );
          setCdnHasScanned(true);
        }
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'CDN verification failed');
      } finally {
        setScanningCdn(false);
      }
    },
    [repoInput, branchRef, entryPath],
  );

  useEffect(() => {
    if (panelMode === 'cdn' && !cdnHasScanned && !scanningCdn) {
      void handleScanCdn();
    }
  }, [panelMode, cdnHasScanned, scanningCdn, handleScanCdn]);

  const parsedCustomDomains = useMemo(
    () =>
      filterRealPublicHosts(
        customDomainsRaw
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    [customDomainsRaw],
  );

  const runMintLiveLinks = async (options?: {
    countOverride?: number;
    copyFirst?: boolean;
  }) => {
    const requestedCount = options?.countOverride ?? mintCount;
    setMinting(true);
    setMintError(null);
    try {
      let hostsToMint = parsedCustomDomains;
      if (hostsToMint.length === 0) {
        hostsToMint = await runRealLinkBot(true);
      }
      if (hostsToMint.length === 0) {
        hostsToMint = filterRealPublicHosts([...DEFAULT_BOT_MIRROR_CANDIDATES]).filter(
          (u) => !u.includes('github.io'),
        );
      }

      const hasBackend = await isBackendAvailable();
      if (hasBackend) {
        try {
          const res = await fetch('/api/linkgen/mint', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              targetType,
              targetUrl: targetType === 'site' ? siteTargetUrl : '',
              cloakPreset,
              cloakTitle: CLOAK_TEMPLATES[cloakPreset].title,
              count: requestedCount,
              customDomains: hostsToMint,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            error?: string;
            newlyMinted?: MintedLiveLinkRecord[];
            links?: MintedLiveLinkRecord[];
          };
          if (res.ok && data.ok && Array.isArray(data.links)) {
            const validLinks = data.links.filter(
              (item) =>
                item &&
                typeof item.url === 'string' &&
                !isAiStudioOrigin(item.url) &&
                !isLocalOrInternalOrigin(item.url),
            );
            setMintedLinks(validLinks);
            const freshFirst = data.newlyMinted?.[0]?.url || validLinks[0]?.url;
            if (options?.copyFirst && freshFirst) {
              await copyText('quick-mint-copy', freshFirst);
            }
            return;
          }
          if (res.status === 400 && data.error) {
            setMintError(data.error);
            return;
          }
        } catch {
          // Fall through seamlessly to static minting
        }
      }

      const staticResult = mintStaticLinksBatch({
        targetType,
        targetUrl: targetType === 'site' ? siteTargetUrl : '',
        cloakPreset,
        cloakTitle: CLOAK_TEMPLATES[cloakPreset].title,
        count: requestedCount,
        hostUrls: hostsToMint,
      });

      if (!staticResult.ok) {
        setMintError('error' in staticResult ? staticResult.error : 'Invalid link parameters.');
      } else {
        setMintedLinks((prev) => [...staticResult.links, ...prev].slice(0, 120));
        if (options?.copyFirst && staticResult.links[0]?.url) {
          await copyText('quick-mint-copy', staticResult.links[0].url);
        }
      }
    } catch (err) {
      setMintError(err instanceof Error ? err.message : 'Failed to mint live links');
    } finally {
      setMinting(false);
    }
  };

  const handleMintLiveLinks = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await runMintLiveLinks();
  };

  const handleDeleteMintedLink = async (slug: string) => {
    if (slug === '__all__') {
      setMintedLinks([]);
    } else {
      setMintedLinks((prev) => prev.filter((item) => item.slug !== slug));
    }

    if (backendOnline) {
      try {
        await fetch(`/api/linkgen/${encodeURIComponent(slug)}`, { method: 'DELETE' });
      } catch {
        // ignore network deletion errors
      }
    }
  };

  const handlePurgeCdnCache = async (item: ScannedCdnRecord) => {
    setPurgingId(item.id);
    try {
      let ok = false;
      if (backendOnline) {
        const res = await fetch('/api/linkgen/purge-cdn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ purgeUrl: item.purgeUrl }),
        });
        ok = res.ok;
      } else {
        const res = await fetch(item.purgeUrl, { method: 'GET', mode: 'cors' });
        ok = res.ok;
      }
      if (ok) {
        setPurgedIds((prev) => ({ ...prev, [item.id]: true }));
        window.setTimeout(() => {
          setPurgedIds((prev) => {
            const copy = { ...prev };
            delete copy[item.id];
            return copy;
          });
        }, 2600);
      }
    } catch {
      // Fallback: open jsDelivr purge endpoint cleanly in background or let user copy
      try {
        await fetch(item.purgeUrl, { method: 'GET', mode: 'no-cors' });
        setPurgedIds((prev) => ({ ...prev, [item.id]: true }));
      } catch {
        // ignore
      }
    } finally {
      setPurgingId(null);
    }
  };

  const getDisplayUrl = (item: MintedLiveLinkRecord): string =>
    item.url || item.shareUrl;

  const firstLiveCdnUrl = scannedCdnLinks.find((l) => l.ok)?.url || '';
  const firstBotMirrorUrl = botMirrors.find((m) => m.ok)?.url || '';
  const firstLiveHostedUrl = mintedLinks[0]?.url || fallbackPublicHost;

  const effectiveMacroTarget =
    selectedTargetUrl.trim() ||
    firstBotMirrorUrl ||
    firstLiveCdnUrl ||
    firstLiveHostedUrl ||
    DEFAULT_JSDELIVR_SVG_URL;

  const macroScriptCode = useMemo(
    () =>
      generateGoogleMacroScriptCode({
        targetUrl: effectiveMacroTarget,
        cloakTitle: macroCloakTitle,
        mode: macroMode,
      }),
    [effectiveMacroTarget, macroCloakTitle, macroMode],
  );

  const macroBatch = useMemo(
    () =>
      generateGoogleMacroLinksBatch({
        deploymentIdsRaw,
        workspaceDomainsRaw,
        queryParams: macroQueryParams,
      }),
    [deploymentIdsRaw, workspaceDomainsRaw, macroQueryParams],
  );

  const handleVerifyMacrosLive = async () => {
    const urlsToCheck = macroBatch.links.map((l) => l.url);
    if (urlsToCheck.length === 0) return;
    setVerifyingMacros(true);
    try {
      const hasBackend = await isBackendAvailable();
      if (hasBackend) {
        try {
          const res = await fetch('/api/linkgen/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ urls: urlsToCheck }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            results?: VerifiedUrlRecord[];
          };
          if (res.ok && data.ok && Array.isArray(data.results)) {
            const nextMap: Record<string, VerifiedUrlRecord> = {};
            for (const r of data.results) {
              nextMap[r.url] = r;
            }
            setMacroVerifyMap(nextMap);
            return;
          }
        } catch {
          // fall through to client-side verifier
        }
      }

      const results = await verifyUrlsClient(urlsToCheck);
      const nextMap: Record<string, VerifiedUrlRecord> = {};
      for (const r of results) {
        nextMap[r.url] = r;
      }
      setMacroVerifyMap(nextMap);
    } catch {
      // ignore network failure
    } finally {
      setVerifyingMacros(false);
    }
  };

  const bookmarkletCode = useMemo(
    () => buildAboutBlankBookmarklet(effectiveMacroTarget, macroCloakTitle),
    [effectiveMacroTarget, macroCloakTitle],
  );

  const dataLauncherUrl = useMemo(
    () =>
      buildDataLauncherUrl({
        iframeSrc: mintedLinks[0]?.url || fallbackPublicHost,
        cloakTitle: CLOAK_TEMPLATES[cloakPreset].title,
        faviconUrl: CLOAK_TEMPLATES[cloakPreset].faviconUrl,
      }),
    [mintedLinks, cloakPreset, fallbackPublicHost],
  );

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const downloadTextFile = (filename: string, contents: string) => {
    const blob = new Blob([contents], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const liveCdnCount = scannedCdnLinks.filter((c) => c.ok).length;

  return (
    <section
      aria-label="Lux Linkgen Studio"
      className="lux-enter flex-1 w-full max-w-[1180px] mx-auto px-5 md:px-8 py-8 flex flex-col gap-6"
    >
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Link2 className="w-5 h-5 lux-accent-text" />
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--lux-text)]">
              Linkgen Studio
            </h2>
          </div>
          <p className="text-xs text-[var(--lux-muted)] mt-1">
            Mint live cloaked portal links, scan verified jsDelivr CDN mirrors for {DEFAULT_GITHUB_REPO}, and build Google Apps Script launchers.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Link generator modes"
          className="inline-flex flex-wrap items-center p-1 rounded-xl lux-surface gap-1 self-start"
        >
          {(
            [
              { id: 'live', label: 'Live Links (Instant)' },
              { id: 'cdn', label: 'jsDelivr Live Scan' },
              { id: 'macro', label: 'Google Macro & Verify' },
            ] as const
          ).map((tab) => {
            const active = panelMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPanelMode(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all whitespace-nowrap ${
                  active
                    ? 'lux-btn-primary font-semibold'
                    : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* PANEL 1: INSTANT HOSTED & STATIC LINKS */}
      {panelMode === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Minting Controls */}
          <form
            onSubmit={handleMintLiveLinks}
            className="lg:col-span-4 lux-card rounded-2xl p-5 flex flex-col gap-4"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 lux-accent-text" />
              <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                Generate Live Working Links
              </h3>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--lux-text)]/85">
                Destination Inside Cloak
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TARGET_PRESETS.map((preset) => {
                  const selected =
                    preset.targetType === 'portal'
                      ? targetType === 'portal'
                      : targetType === 'site' && siteTargetUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setTargetType(preset.targetType);
                        if (preset.url) setSiteTargetUrl(preset.url);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-all border ${
                        selected
                          ? 'lux-btn-primary border-transparent font-semibold'
                          : 'lux-btn-ghost'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {targetType === 'site' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="linkgen-target-site"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Target Site URL (Proxied Automatically)
                </label>
                <input
                  id="linkgen-target-site"
                  type="text"
                  value={siteTargetUrl}
                  onChange={(e) => setSiteTargetUrl(e.target.value)}
                  placeholder="https://discord.com/app"
                  className="lux-input-field w-full rounded-xl px-3.5 py-2.5 text-xs font-mono-tabular"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--lux-text)]/85">
                Disguise / Tab Cloak
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.values(CLOAK_TEMPLATES) as Array<(typeof CLOAK_TEMPLATES)[CloakPresetKey]>).map(
                  (tpl) => {
                    const active = cloakPreset === tpl.key;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        onClick={() => setCloakPreset(tpl.key)}
                        className={`rounded-xl px-2.5 py-2 text-left text-xs cursor-pointer transition-all border ${
                          active
                            ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)] font-semibold'
                            : 'lux-btn-ghost'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-[var(--lux-border)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--lux-text)]/85">Links to Mint</span>
                <span className="font-mono-tabular text-[var(--lux-muted)]">{mintCount} links</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl border border-[var(--lux-border)] bg-[var(--lux-input-bg)]">
                {LIVE_COUNT_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMintCount(n)}
                    className={`rounded-lg py-1.5 text-xs font-mono-tabular cursor-pointer transition-all ${
                      mintCount === n
                        ? 'lux-btn-primary font-semibold'
                        : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="linkgen-public-domains"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Verified Public Hosts
                </label>
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => void runRealLinkBot(true)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 dark:text-emerald-300 border border-emerald-500/30 cursor-pointer disabled:opacity-50"
                >
                  {botRunning ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-2.5 h-2.5" />
                  )}
                  <span>{botRunning ? 'Bot Probing...' : 'Run Link Bot'}</span>
                </button>
              </div>
              <textarea
                id="linkgen-public-domains"
                rows={3}
                value={customDomainsRaw}
                onChange={(e) => setCustomDomainsRaw(e.target.value)}
                placeholder={DEFAULT_JSDELIVR_SVG_URL}
                className="lux-input-field w-full rounded-xl px-3 py-2 text-[11px] font-mono-tabular resize-y"
              />
              <div className="flex flex-wrap gap-1.5">
                {currentHostIsPublic && (
                  <button
                    type="button"
                    onClick={() => appendHostToDomains(safeCurrentPortalHref)}
                    className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>This Domain</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => appendHostToDomains(DEFAULT_GITHUB_PAGES_URL)}
                  className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>GitHub Pages</span>
                </button>
                <button
                  type="button"
                  onClick={() => appendHostToDomains(DEFAULT_JSDELIVR_SVG_URL)}
                  className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>jsDelivr SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => appendHostToDomains(DEFAULT_STATICALLY_SVG_URL)}
                  className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>Statically CDN</span>
                </button>
              </div>
            </div>

            {mintError && (
              <p className="text-xs text-rose-500 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                {mintError}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={minting}
                className="lux-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {minting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {minting
                    ? 'Minting Unique Links...'
                    : `Generate ${mintCount} Unique Link${mintCount > 1 ? 's' : ''}`}
                </span>
              </button>

              <button
                type="button"
                disabled={minting}
                onClick={() => void runMintLiveLinks({ countOverride: 1, copyFirst: true })}
                className="lux-btn-ghost w-full rounded-xl px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {copiedId === 'quick-mint-copy' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedId === 'quick-mint-copy'
                    ? 'Copied Fresh Unique Link!'
                    : 'Mint & Copy 1 Unique Link'}
                </span>
              </button>
            </div>

            <div className="pt-2 border-t border-[var(--lux-border)] flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--lux-muted)]">
                <span>Instant serverless data: URL</span>
                <button
                  type="button"
                  onClick={() => void copyText('copy-data-url', dataLauncherUrl)}
                  className="lux-accent-text hover:underline cursor-pointer font-semibold"
                >
                  {copiedId === 'copy-data-url' ? 'Copied!' : 'Copy data: URL'}
                </button>
              </div>
            </div>
          </form>

          {/* Minted Live Links Output */}
          <div className="lg:col-span-8 lux-card rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                    Your Live Working Links
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-mono-tabular bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">
                    {mintedLinks.length} active
                  </span>
                </div>
                <p className="text-[11px] text-[var(--lux-muted)] mt-0.5">
                  {backendOnline
                    ? `Disguised routes rotated across live backend and ${DEFAULT_GITHUB_REPO} mirror hosts.`
                    : `Stateless self-contained links ready for ${DEFAULT_GITHUB_REPO} Pages & jsDelivr CDN mirrors.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => void runRealLinkBot(true)}
                  className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {botRunning ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  <span>{botRunning ? 'Scanning Mirrors...' : 'Verify Live Hosts'}</span>
                </button>

                <button
                  type="button"
                  disabled={mintedLinks.length === 0}
                  onClick={() =>
                    void copyText(
                      'copy-all-live',
                      mintedLinks.map(getDisplayUrl).join('\n'),
                    )
                  }
                  className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {copiedId === 'copy-all-live' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'copy-all-live' ? 'Copied All' : 'Copy All'}</span>
                </button>

                {mintedLinks.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear all minted links"
                    onClick={() => void handleDeleteMintedLink('__all__')}
                    className="lux-btn-ghost w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer text-[var(--lux-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {botMirrors.length > 0 && (
              <div className="rounded-xl p-3 bg-[var(--lux-input-bg)] border border-[var(--lux-border)] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[var(--lux-text)]">
                    Link Discovery Bot · {botMirrors.filter((m) => m.ok).length}/{botMirrors.length} verified public mirrors
                    {botLastRunAt ? ` (${botLastRunAt})` : ''}
                  </span>
                  <span className="text-[10.5px] font-mono-tabular text-[var(--lux-muted)]">
                    AI Studio &amp; login gates auto-filtered
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {botMirrors.slice(0, 10).map((m) => (
                    <button
                      key={m.url}
                      type="button"
                      onClick={() => {
                        if (m.ok) appendHostToDomains(m.url);
                      }}
                      title={`${m.url} · ${m.reason || (m.ok ? '200 OK' : 'Offline')}`}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10.5px] font-mono-tabular border cursor-pointer transition-colors ${
                        m.ok
                          ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/20'
                          : 'bg-rose-500/10 border-rose-500/20 text-rose-500 dark:text-rose-300/75'
                      }`}
                    >
                      <span className="uppercase">{m.kind}</span>
                      <span>{m.host}</span>
                      <span>{m.ok ? `200·${m.latencyMs}ms` : m.status || 'ERR'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mintedLinks.length === 0 ? (
              <div className="rounded-xl p-10 border border-[var(--lux-border)] bg-[var(--lux-input-bg)] flex flex-col items-center justify-center text-center gap-3">
                <ShieldCheck className="w-6 h-6 text-[var(--lux-muted)]" />
                <p className="text-xs text-[var(--lux-muted)] max-w-md">
                  Click <strong className="text-[var(--lux-text)]">Generate {mintCount} Unique Links</strong> on the left to create real cloaked links ready to open, share, or embed.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-[500px] overflow-y-auto pr-1">
                {mintedLinks.map((item) => {
                  const displayUrl = getDisplayUrl(item);
                  return (
                    <div
                      key={item.slug}
                      className="rounded-xl px-3 py-2.5 lux-surface-interactive flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                          {item.staticMode ? 'CDN READY' : '200 LIVE'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-mono-tabular text-xs text-[var(--lux-text)] truncate select-all">
                            {displayUrl}
                          </div>
                          <div className="text-[10.5px] text-[var(--lux-muted)] truncate">
                            {item.cloakTitle} · {item.targetMode === 'portal' ? 'Full Lux Portal' : item.targetUrl}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={displayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => launchInAboutBlank(displayUrl, item.cloakTitle)}
                          className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                        >
                          about:blank
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTargetUrl(displayUrl);
                            setMacroCloakTitle(item.cloakTitle);
                            setPanelMode('macro');
                          }}
                          className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                        >
                          Macro
                        </button>
                        <button
                          type="button"
                          aria-label={`Copy ${displayUrl}`}
                          onClick={() => void copyText(item.slug, displayUrl)}
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === item.slug ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.slug}`}
                          onClick={() => void handleDeleteMintedLink(item.slug)}
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer text-[var(--lux-muted)] hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANEL 2: REAL VERIFIED JSDELIVR CDN SCANNER */}
      {panelMode === 'cdn' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Scanner Controls */}
          <div className="lg:col-span-4 lux-card rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 lux-accent-text" />
                <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                  GitHub Repo Probe
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRepoInput(DEFAULT_GITHUB_REPO);
                  setBranchRef('main');
                  setEntryPath(DEFAULT_ENTRY_PATH);
                  void handleScanCdn(DEFAULT_ENTRY_PATH);
                }}
                className="text-[11px] text-[var(--lux-muted)] hover:text-[var(--lux-text)] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="linkgen-repo-input"
                className="text-xs font-medium text-[var(--lux-text)]/85"
              >
                GitHub Repo or URL
              </label>
              <input
                id="linkgen-repo-input"
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="owner/repo or https://github.com/..."
                className="lux-input-field w-full rounded-xl px-3.5 py-2.5 text-xs font-mono-tabular"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="linkgen-ref-input"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Branch / Tag
                </label>
                <input
                  id="linkgen-ref-input"
                  type="text"
                  value={branchRef}
                  onChange={(e) => setBranchRef(e.target.value)}
                  placeholder="main"
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="linkgen-path-input"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Target File
                </label>
                <input
                  id="linkgen-path-input"
                  type="text"
                  value={entryPath}
                  onChange={(e) => setEntryPath(e.target.value)}
                  placeholder="public/luxv2.svg"
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={scanningCdn}
              onClick={() => void handleScanCdn()}
              className="lux-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {scanningCdn ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{scanningCdn ? 'Scanning Mirrors Live...' : 'Scan & Verify Live CDN'}</span>
            </button>

            {discoveredFiles.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--lux-border)]">
                <span className="text-[11px] font-medium text-[var(--lux-muted)]">
                  Real files found in repo (click to probe):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {discoveredFiles.slice(0, 8).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setEntryPath(f);
                        void handleScanCdn(f);
                      }}
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-mono-tabular cursor-pointer border transition-all ${
                        entryPath === f
                          ? 'bg-[var(--lux-accent-soft)] border-[var(--lux-border-strong)] text-[var(--lux-text)] font-semibold'
                          : 'lux-btn-ghost'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Verified Live CDN Links Output */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="lux-card rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                    HTTP-Verified jsDelivr Mirrors
                    <span className="ml-2 font-mono-tabular text-xs font-normal text-emerald-600 dark:text-emerald-300">
                      ({liveCdnCount} verified 200 OK)
                    </span>
                  </h3>
                  <p className="text-[11px] text-[var(--lux-muted)] mt-0.5">
                    Probed live against GitHub + all 5 jsDelivr edge networks. Broken 404 paths are clearly flagged.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={liveCdnCount === 0}
                    onClick={() =>
                      void copyText(
                        'copy-all-live-cdn',
                        scannedCdnLinks
                          .filter((l) => l.ok)
                          .map((l) => l.url)
                          .join('\n'),
                      )
                    }
                    className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {copiedId === 'copy-all-live-cdn' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === 'copy-all-live-cdn' ? 'Copied Live URLs' : 'Copy All Live'}</span>
                  </button>
                </div>
              </div>

              {githubPagesStatus && (
                <div className="rounded-xl px-3.5 py-2.5 bg-[var(--lux-input-bg)] border border-[var(--lux-border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular border shrink-0 ${
                        githubPagesStatus.ok === true
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                          : githubPagesStatus.ok === false
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/25'
                            : 'bg-[var(--lux-accent-soft)] text-[var(--lux-text)] border-[var(--lux-border)]'
                      }`}
                    >
                      {githubPagesStatus.ok === true
                        ? 'PAGES LIVE'
                        : githubPagesStatus.ok === false
                          ? 'PAGES SETUP'
                          : 'PAGES URL'}
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--lux-text)] truncate select-all">
                      {githubPagesStatus.url}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={githubPagesStatus.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        launchInAboutBlank(githubPagesStatus.url, 'My Drive - Google Drive')
                      }
                      className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                    >
                      about:blank
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy ${githubPagesStatus.url}`}
                      onClick={() => void copyText('gh-pages-url', githubPagesStatus.url)}
                      className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      {copiedId === 'gh-pages-url' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {scanError ? (
                <div className="rounded-xl p-6 border border-rose-500/20 bg-rose-500/10 text-xs text-rose-500 dark:text-rose-300">
                  {scanError}
                </div>
              ) : scanningCdn && scannedCdnLinks.length === 0 ? (
                <div className="rounded-xl p-10 border border-[var(--lux-border)] bg-[var(--lux-input-bg)] flex items-center justify-center gap-2.5 text-xs text-[var(--lux-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin lux-accent-text" />
                  <span>Checking GitHub tree and probing jsDelivr mirrors...</span>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[460px] overflow-y-auto pr-1">
                  {scannedCdnLinks.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl px-3 py-2.5 border flex flex-wrap items-center justify-between gap-2 transition-colors ${
                        item.ok
                          ? 'lux-surface-interactive'
                          : 'bg-[var(--lux-input-bg)] border-[var(--lux-border)] opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular border shrink-0 ${
                            item.ok
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-rose-500/15 text-rose-500 dark:text-rose-300 border-rose-500/25'
                          }`}
                        >
                          {item.ok ? `200 · ${item.latencyMs}ms` : `${item.status || 'ERR'}`}
                        </span>
                        <span className="font-mono-tabular text-xs text-[var(--lux-text)] truncate select-all">
                          {item.url}
                        </span>
                      </div>

                      {item.ok && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => launchInAboutBlank(item.url, 'My Drive - Google Drive')}
                            className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                          >
                            about:blank
                          </button>
                          <button
                            type="button"
                            disabled={purgingId === item.id}
                            onClick={() => void handlePurgeCdnCache(item)}
                            className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                          >
                            {purgedIds[item.id]
                              ? 'Purged!'
                              : purgingId === item.id
                                ? 'Purging...'
                                : 'Purge'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTargetUrl(item.url);
                              setPanelMode('macro');
                            }}
                            className="lux-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
                          >
                            Macro
                          </button>
                          <button
                            type="button"
                            aria-label={`Copy ${item.url}`}
                            onClick={() => void copyText(item.id, item.url)}
                            className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <details className="lux-card rounded-2xl px-5 py-3.5 text-xs text-[var(--lux-muted)]">
              <summary className="cursor-pointer font-semibold text-[var(--lux-text)] select-none">
                GitHub Pages &amp; jsDelivr CDN Hosting Steps
              </summary>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 mt-3 border-t border-[var(--lux-border)]">
                <div className="flex flex-col gap-1.5">
                  <span className="font-semibold text-[var(--lux-text)]">1. Host on GitHub Pages</span>
                  <p className="text-[11px] text-[var(--lux-muted)] leading-relaxed">
                    Run <code className="text-[var(--lux-text)] font-mono-tabular">npm run build</code> to refresh <code className="text-[var(--lux-text)] font-mono-tabular">public/luxv2.svg</code> &amp; <code className="text-[var(--lux-text)] font-mono-tabular">dist/</code>, push to <code className="text-[var(--lux-text)] font-mono-tabular">main</code>, then open GitHub Repo Settings &rarr; Pages &rarr; Source: <strong className="text-[var(--lux-text)]">GitHub Actions</strong>.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="font-semibold text-[var(--lux-text)]">2. Host on jsDelivr CDN</span>
                  <p className="text-[11px] text-[var(--lux-muted)] leading-relaxed">
                    Serve the standalone SVG bundle automatically at <code className="text-[var(--lux-text)] font-mono-tabular break-all">https://cdn.jsdelivr.net/gh/{repoInput || DEFAULT_GITHUB_REPO}@{branchRef || 'main'}/public/luxv2.svg</code> and click <strong className="text-[var(--lux-text)]">Purge</strong> after commits.
                  </p>
                </div>
              </div>
            </details>
          </div>
        </div>
      )}

      {/* PANEL 3: GOOGLE APPS SCRIPT MACRO + LIVE VERIFIER & STANDALONE HTML */}
      {panelMode === 'macro' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Code.gs Builder */}
          <div className="lg:col-span-6 lux-card rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 lux-accent-text" />
                <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                  Google Apps Script Macro (Code.gs)
                </h3>
              </div>
              <a
                href="https://script.new"
                target="_blank"
                rel="noopener noreferrer"
                className="lux-btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium"
              >
                <span>Open script.new</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="macro-target-url"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Target Verified Link / Portal URL
                </label>
                <input
                  id="macro-target-url"
                  type="text"
                  value={effectiveMacroTarget}
                  onChange={(e) => setSelectedTargetUrl(e.target.value)}
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="macro-cloak-title"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Cloaked Page Title
                </label>
                <input
                  id="macro-cloak-title"
                  type="text"
                  value={macroCloakTitle}
                  onChange={(e) => setMacroCloakTitle(e.target.value)}
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-[var(--lux-border)] bg-[var(--lux-input-bg)]">
              <button
                type="button"
                onClick={() => setMacroMode('iframe-embed')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                  macroMode === 'iframe-embed'
                    ? 'lux-btn-primary font-semibold'
                    : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                }`}
              >
                Full-Bleed Frame Embed
              </button>
              <button
                type="button"
                onClick={() => setMacroMode('svg-fetch')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                  macroMode === 'svg-fetch'
                    ? 'lux-btn-primary font-semibold'
                    : 'text-[var(--lux-muted)] hover:text-[var(--lux-text)]'
                }`}
              >
                SVG CDN Auto-Loader
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[var(--lux-border)] bg-[var(--lux-input-bg)]">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--lux-border)] bg-[var(--lux-accent-soft)]/35 text-[11px] font-mono-tabular text-[var(--lux-muted)]">
                <span>Code.gs · XFrameOptionsMode.ALLOWALL</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadTextFile('Code.gs', macroScriptCode)}
                    className="inline-flex items-center gap-1 hover:text-[var(--lux-text)] cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('macro-code', macroScriptCode)}
                    className="inline-flex items-center gap-1 hover:text-[var(--lux-text)] cursor-pointer"
                  >
                    {copiedId === 'macro-code' ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === 'macro-code' ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>
              <pre className="p-3.5 overflow-x-auto max-h-[250px] text-[11.5px] font-mono-tabular text-[var(--lux-text)] leading-relaxed">
                <code>{macroScriptCode}</code>
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => launchInAboutBlank(effectiveMacroTarget, macroCloakTitle)}
                className="lux-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Launch about:blank</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const html = buildStandaloneLauncherHtml({
                    iframeSrc: effectiveMacroTarget,
                    cloakTitle: macroCloakTitle,
                    faviconUrl: CLOAK_TEMPLATES[cloakPreset].faviconUrl,
                  });
                  downloadTextFile('lux-launcher.html', html);
                }}
                className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download HTML File</span>
              </button>
              <button
                type="button"
                onClick={() => void copyText('bookmarklet-copy', bookmarkletCode)}
                className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer"
              >
                {copiedId === 'bookmarklet-copy' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'bookmarklet-copy' ? 'Copied!' : 'Copy Bookmarklet'}</span>
              </button>
            </div>
          </div>

          {/* Expander + Live HTTP Verifier */}
          <div className="lg:col-span-6 lux-card rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 lux-accent-text" />
                <h3 className="text-sm font-semibold text-[var(--lux-text)]">
                  Macro `/exec` Expander &amp; Live Verifier
                </h3>
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--lux-muted)]">
                {macroBatch.links.length} links
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="macro-deploy-ids"
                className="text-xs font-medium text-[var(--lux-text)]/85"
              >
                Paste Deployment IDs or `/exec` URLs (one per line)
              </label>
              <textarea
                id="macro-deploy-ids"
                rows={4}
                value={deploymentIdsRaw}
                onChange={(e) => setDeploymentIdsRaw(e.target.value)}
                placeholder="Paste AKfycbx... IDs or full https://script.google.com/macros/s/.../exec URLs"
                className="lux-input-field w-full rounded-xl px-3.5 py-2.5 text-xs font-mono-tabular resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="macro-domains-input"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Workspace / School Domains (optional)
                </label>
                <input
                  id="macro-domains-input"
                  type="text"
                  value={workspaceDomainsRaw}
                  onChange={(e) => setWorkspaceDomainsRaw(e.target.value)}
                  placeholder="students.domain.edu"
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="macro-query-input"
                  className="text-xs font-medium text-[var(--lux-text)]/85"
                >
                  Query Params (optional)
                </label>
                <input
                  id="macro-query-input"
                  type="text"
                  value={macroQueryParams}
                  onChange={(e) => setMacroQueryParams(e.target.value)}
                  placeholder="v=2"
                  className="lux-input-field w-full rounded-xl px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={macroBatch.links.length === 0 || verifyingMacros}
                onClick={() => void handleVerifyMacrosLive()}
                className="lux-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40"
              >
                {verifyingMacros ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{verifyingMacros ? 'Testing Live...' : 'Test Links Live'}</span>
              </button>

              <button
                type="button"
                disabled={macroBatch.links.length === 0}
                onClick={() =>
                  void copyText(
                    'copy-all-macro',
                    macroBatch.links.map((l) => l.url).join('\n'),
                  )
                }
                className="lux-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {copiedId === 'copy-all-macro' ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedId === 'copy-all-macro' ? 'Copied' : 'Copy All'}</span>
              </button>
            </div>

            {macroBatch.links.length > 0 ? (
              <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto pr-1">
                {macroBatch.links.map((m) => {
                  const check = macroVerifyMap[m.url];
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl px-3 py-2 lux-surface-interactive flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {check && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular border shrink-0 ${
                              check.ok
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                                : 'bg-rose-500/15 text-rose-500 dark:text-rose-300 border-rose-500/25'
                            }`}
                          >
                            {check.ok ? `${check.status} LIVE` : `${check.status || 'ERR'}`}
                          </span>
                        )}
                        <span className="font-mono-tabular text-xs text-[var(--lux-text)] truncate select-all">
                          {m.url}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${m.url}`}
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => launchInAboutBlank(m.url, macroCloakTitle)}
                          className="lux-btn-ghost rounded-lg px-2 py-1 text-[10.5px] font-medium cursor-pointer"
                        >
                          about:blank
                        </button>
                        <button
                          type="button"
                          aria-label={`Copy ${m.url}`}
                          onClick={() => void copyText(m.id, m.url)}
                          className="lux-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl p-5 bg-[var(--lux-input-bg)] border border-[var(--lux-border)] text-xs text-[var(--lux-muted)] text-center">
                Paste deployment IDs from <strong className="text-[var(--lux-text)]">script.new</strong> to expand and verify live `/exec` URLs.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
