import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GITHUB_REPO,
  buildAboutBlankBookmarklet,
  buildDataLauncherUrl,
  buildStandaloneLauncherHtml,
  buildStaticMintedUrl,
  decodeMintedLinkToken,
  deriveGithubPagesUrl,
  encodeMintedLinkToken,
  extractDeploymentIds,
  filterRealPublicHosts,
  generateGoogleMacroLinksBatch,
  generateGoogleMacroScriptCode,
  generateJsDelivrBatch,
  isAiStudioOrigin,
  isPublicDeployableUrl,
  mintStaticLinksBatch,
  normalizeGithubRepoInput,
  sortScannedCdnRecords,
} from './linkGenerator';

test('normalizeGithubRepoInput handles owner/repo and GitHub URLs cleanly', () => {
  assert.equal(DEFAULT_GITHUB_REPO, 'Lunorrr/LUXXXV678');
  assert.equal(normalizeGithubRepoInput('Lunorrr/LUXXXV678'), 'Lunorrr/LUXXXV678');
  assert.equal(
    normalizeGithubRepoInput('https://github.com/Lunorrr/LUXXXV678.git'),
    'Lunorrr/LUXXXV678',
  );
  assert.equal(
    normalizeGithubRepoInput('github.com/my-org/lux-portal/tree/main'),
    'my-org/lux-portal',
  );
  assert.equal(normalizeGithubRepoInput('invalid-only'), null);
  assert.equal(deriveGithubPagesUrl('Lunorrr/LUXXXV678'), 'https://lunorrr.github.io/LUXXXV678/');
  assert.equal(deriveGithubPagesUrl('Lunorrr/Lunorrr.github.io'), 'https://lunorrr.github.io/');
});

test('minted link payload codec round-trips portal & site targets cleanly and rejects unsafe schemes', () => {
  const portalToken = encodeMintedLinkToken({ c: 'docs' });
  assert.deepEqual(decodeMintedLinkToken(portalToken), { c: 'docs' });

  const siteToken = encodeMintedLinkToken({
    c: 'canvas',
    t: 'https://discord.com/app',
    l: 'Custom Course',
  });
  assert.deepEqual(decodeMintedLinkToken(siteToken), {
    c: 'canvas',
    t: 'https://discord.com/app',
    l: 'Custom Course',
  });

  const unsafeToken = encodeMintedLinkToken({ c: 'drive', t: 'javascript:alert(1)' });
  assert.deepEqual(decodeMintedLinkToken(unsafeToken), { c: 'drive' });

  const staticUrl = buildStaticMintedUrl({
    baseHostUrl: 'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
    targetMode: 'site',
    targetUrl: 'https://discord.com/app',
    cloakPreset: 'drive',
    slug: 'drive-folder-1234abcd',
  });
  const parsed = new URL(staticUrl);
  assert.equal(parsed.searchParams.get('id'), 'drive-folder-1234abcd');
  assert.equal(
    decodeMintedLinkToken(parsed.searchParams.get('d') || '')?.t,
    'https://discord.com/app',
  );

  const batch = mintStaticLinksBatch({
    targetType: 'site',
    targetUrl: 'discord.com/app',
    cloakPreset: 'classroom',
    count: 4,
    hostUrls: ['https://lunorrr.github.io/LUXXXV678/'],
  });
  assert.equal(batch.ok, true);
  if (batch.ok) {
    assert.equal(batch.links.length, 4);
    assert.equal(batch.links[0].staticMode, true);
    assert.equal(batch.links[0].targetUrl, 'https://discord.com/app');
  }

  const badBatch = mintStaticLinksBatch({
    targetType: 'site',
    targetUrl: 'javascript:alert(1)',
    cloakPreset: 'drive',
    count: 1,
    hostUrls: ['https://lunorrr.github.io/LUXXXV678/'],
  });
  assert.equal(badBatch.ok, false);
});

test('generateJsDelivrBatch produces distinct CDN mirror URLs and purge links up to requested count', () => {
  const res = generateJsDelivrBatch({
    ownerRepo: 'https://github.com/Lunorrr/LUXXXV678',
    ref: 'main',
    entryPath: 'public/luxv2.svg',
    count: 25,
  });
  assert.equal(res.normalizedRepo, 'Lunorrr/LUXXXV678');
  assert.equal(res.links.length, 25);
  assert.equal(
    res.links[0].url,
    'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
  );
  assert.equal(
    res.links[1].url,
    'https://fastly.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
  );
  assert.equal(
    res.links[0].purgeUrl,
    'https://purge.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
  );
  const uniqueUrls = new Set(res.links.map((l) => l.url));
  assert.equal(uniqueUrls.size, 25);
});

test('extractDeploymentIds and generateGoogleMacroLinksBatch expand real deployment IDs and workspace domains', () => {
  const rawIds = `
    AKfycbxTestDeploymentAlpha123456
    https://script.google.com/macros/s/AKfycbxSecondDeployBeta789012/exec
    short
  `;
  const ids = extractDeploymentIds(rawIds);
  assert.deepEqual(ids, [
    'AKfycbxTestDeploymentAlpha123456',
    'AKfycbxSecondDeployBeta789012',
  ]);

  const batch = generateGoogleMacroLinksBatch({
    deploymentIdsRaw: rawIds,
    workspaceDomainsRaw: 'students.school.edu',
    queryParams: 'v=2',
  });
  assert.equal(batch.links.length, 4);
  assert.equal(
    batch.links[0].url,
    'https://script.google.com/macros/s/AKfycbxTestDeploymentAlpha123456/exec?v=2',
  );
  assert.equal(
    batch.links[1].url,
    'https://script.google.com/a/macros/students.school.edu/s/AKfycbxTestDeploymentAlpha123456/exec?v=2',
  );
});

test('generateGoogleMacroScriptCode emits valid ALLOWALL HtmlService script and launchers wrap cleanly', () => {
  const gs = generateGoogleMacroScriptCode({
    targetUrl: 'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
    cloakTitle: 'Google Docs',
    mode: 'svg-fetch',
  });
  assert.ok(gs.includes('function doGet(e)'));
  assert.ok(gs.includes('XFrameOptionsMode.ALLOWALL'));
  assert.ok(gs.includes('https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg'));
  assert.ok(gs.includes('width:100vw;height:100vh'));
  assert.ok(gs.includes('<link rel="icon"'));

  const bm = buildAboutBlankBookmarklet(
    'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
    'My Drive - Google Drive',
  );
  assert.ok(bm.startsWith('javascript:(function(){'));
  assert.ok(bm.includes('about:blank'));

  const html = buildStandaloneLauncherHtml({
    iframeSrc: '/gw/https/discord.com/app',
    cloakTitle: 'Dashboard <Canvas>',
  });
  assert.ok(html.includes('<title>Dashboard &lt;Canvas&gt;</title>'));
  assert.ok(html.includes('src="/gw/https/discord.com/app"'));

  const dataUrl = buildDataLauncherUrl({
    iframeSrc: 'https://example.com/',
    cloakTitle: 'My Drive',
  });
  assert.ok(dataUrl.startsWith('data:text/html;base64,'));
});

test('sortScannedCdnRecords prioritizes ok mirrors for the selected primary file ahead of faster alt files', () => {
  const sorted = sortScannedCdnRecords(
    [
      {
        id: 'alt-fast',
        mirror: 'cdn.jsdelivr.net',
        ref: 'main',
        path: 'index.html',
        url: 'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/index.html',
        purgeUrl: 'https://purge.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/index.html',
        ok: true,
        status: 200,
        contentType: 'text/html',
        latencyMs: 12,
      },
      {
        id: 'primary-ok',
        mirror: 'fastly.jsdelivr.net',
        ref: 'main',
        path: 'public/luxv2.svg',
        url: 'https://fastly.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
        purgeUrl: 'https://purge.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
        ok: true,
        status: 200,
        contentType: 'image/svg+xml',
        latencyMs: 38,
      },
      {
        id: 'primary-404',
        mirror: 'gcore.jsdelivr.net',
        ref: 'main',
        path: 'public/luxv2.svg',
        url: 'https://gcore.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
        purgeUrl: 'https://purge.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
        ok: false,
        status: 404,
        contentType: '',
        latencyMs: 9,
      },
    ],
    'public/luxv2.svg',
  );
  assert.deepEqual(
    sorted.map((r) => r.id),
    ['primary-ok', 'alt-fast', 'primary-404'],
  );
});

test('AI Studio and local preview URLs are rejected and mintStaticLinksBatch falls back to real jsDelivr mirrors', () => {
  assert.equal(
    isAiStudioOrigin('https://ais-pre-abc123def-456789.us-west2.run.app'),
    true,
  );
  assert.equal(
    isAiStudioOrigin('https://ais-dev-xyz987-12345.us-east1.run.app/portal'),
    true,
  );
  assert.equal(
    isAiStudioOrigin('https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg'),
    false,
  );
  assert.equal(
    isPublicDeployableUrl('https://ais-pre-abc123def-456789.us-west2.run.app'),
    false,
  );
  assert.equal(
    isPublicDeployableUrl('https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg'),
    true,
  );

  const filtered = filterRealPublicHosts([
    'https://ais-pre-abc123-456.us-west2.run.app',
    'http://localhost:3000',
    'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
    'https://fastly.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
  ]);
  assert.deepEqual(filtered, [
    'https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
    'https://fastly.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg',
  ]);

  const batch = mintStaticLinksBatch({
    targetType: 'portal',
    targetUrl: '',
    cloakPreset: 'drive',
    count: 5,
    hostUrls: ['https://ais-pre-fake-123.us-west2.run.app'],
  });
  assert.equal(batch.ok, true);
  if (batch.ok) {
    assert.equal(batch.links.length, 5);
    for (const link of batch.links) {
      assert.equal(isAiStudioOrigin(link.url), false);
      assert.ok(link.url.includes('jsdelivr.net'));
      assert.ok(link.url.includes('?id='));
    }
  }
});
