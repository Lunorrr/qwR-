import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_ADMIN_SITE_CONFIG,
  USER_ROLE_META,
  normalizeAdminSiteConfig,
} from './adminAuth';
import { buildDmThreadId } from './chatAuthHelpers';
import {
  detectSavedOrClonedEnvironment,
  isAllowedOriginHeader,
  isScraperUserAgent,
} from './antiClone';
import {
  buildStaticMintedUrl,
  mintStaticLinksBatch,
} from './linkGenerator';

test('mintStaticLinksBatch produces 100 unique URLs on repeated count=1 calls even with one host', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const res = mintStaticLinksBatch({
      targetType: 'portal',
      targetUrl: '',
      cloakPreset: 'drive',
      count: 1,
      hostUrls: ['https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg'],
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.links.length, 1);
      seen.add(res.links[0].url);
    }
  }
  assert.equal(seen.size, 100);
});

test('mintStaticLinksBatch produces 25 unique URLs in a single batch even with one host', () => {
  const res = mintStaticLinksBatch({
    targetType: 'site',
    targetUrl: 'https://example.com',
    cloakPreset: 'classroom',
    count: 25,
    hostUrls: ['https://cdn.jsdelivr.net/gh/Lunorrr/LUXXXV678@main/public/luxv2.svg'],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.links.length, 25);
    const unique = new Set(res.links.map((l) => l.url));
    assert.equal(unique.size, 25);
  }
});

test('buildStaticMintedUrl embeds distinct nonces when called sequentially', () => {
  const a = buildStaticMintedUrl({
    baseHostUrl: 'https://lunorrr.github.io/LUXXXV678/',
    targetMode: 'portal',
    targetUrl: '',
    cloakPreset: 'drive',
    slug: 'drive-folder-abc',
  });
  const b = buildStaticMintedUrl({
    baseHostUrl: 'https://lunorrr.github.io/LUXXXV678/',
    targetMode: 'portal',
    targetUrl: '',
    cloakPreset: 'drive',
    slug: 'drive-folder-abc',
  });
  assert.notEqual(a, b);
});

test('normalizeAdminSiteConfig clamps chatSlowmodeSeconds and preserves protectSource', () => {
  const high = normalizeAdminSiteConfig({
    features: { chatSlowmodeSeconds: 999, protectSource: false },
  });
  assert.equal(high.features.chatSlowmodeSeconds, 60);
  assert.equal(high.features.protectSource, false);

  const negative = normalizeAdminSiteConfig({
    features: { chatSlowmodeSeconds: -12 },
  });
  assert.equal(negative.features.chatSlowmodeSeconds, 0);
  assert.equal(negative.features.protectSource, DEFAULT_ADMIN_SITE_CONFIG.features.protectSource);
});

test('USER_ROLE_META assigns moderation only to staff roles and keeps muted non-privileged', () => {
  assert.equal(USER_ROLE_META.owner.canModerateChat, true);
  assert.equal(USER_ROLE_META.admin.canModerateChat, true);
  assert.equal(USER_ROLE_META.moderator.canModerateChat, true);
  assert.equal(USER_ROLE_META.vip.canModerateChat, false);
  assert.equal(USER_ROLE_META.vip.bypassesSlowmode, true);
  assert.equal(USER_ROLE_META.member.canModerateChat, false);
  assert.equal(USER_ROLE_META.muted.isStaff, false);
  assert.equal(USER_ROLE_META.muted.bypassesSlowmode, false);
});

test('buildDmThreadId is symmetric regardless of participant argument order', () => {
  const a = buildDmThreadId('3AlfZ3vYhMUNCxgyuvWfM071bxW2', 'pvwzIC3NJlXjYJTaPitAr1nNBZI3');
  const b = buildDmThreadId('pvwzIC3NJlXjYJTaPitAr1nNBZI3', '3AlfZ3vYhMUNCxgyuvWfM071bxW2');
  assert.equal(a, b);
  assert.equal(a, '3AlfZ3vYhMUNCxgyuvWfM071bxW2_pvwzIC3NJlXjYJTaPitAr1nNBZI3');
});

test('firestore.rules allows checking non-existent own DM thread without oracle and configures new owner', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /noirmusicsupport@gmail\.com/);
  assert.match(rules, /function isOwnDmThreadId\(threadId\)/);
  assert.match(rules, /allow get: if isSignedIn\(\)[\s\S]*?\(resource == null && isOwnDmThreadId\(threadId\)\)/);
  assert.match(
    rules,
    /match \/userRoles\/\{uid\}[\s\S]*?allow create, update: if isAdmin\(\)[\s\S]*?allow delete: if isAdmin\(\)/,
  );
  assert.match(rules, /'purple', 'rose', 'amber', 'emerald', 'sky', 'zinc', 'red'/);
  assert.match(rules, /!isMutedUser\(\)/);
  assert.match(rules, /chatSlowmodeSeconds/);
  assert.match(rules, /protectSource/);
});

test('detectSavedOrClonedEnvironment blocks saved files, scraper snapshots, and unverified clone hosts', () => {
  const fileCheck = detectSavedOrClonedEnvironment({
    protocol: 'file:',
    hostname: '',
    href: 'file:///Users/test/Desktop/Lux.html',
  });
  assert.equal(fileCheck.blocked, true);
  assert.equal(fileCheck.reason, 'saved_file');

  const scraperCheck = detectSavedOrClonedEnvironment({
    protocol: 'https:',
    hostname: 'localhost',
    htmlContent: '<!-- Page saved with SingleFile url: https://example.com -->',
  });
  assert.equal(scraperCheck.blocked, true);
  assert.equal(scraperCheck.reason, 'scraper_snapshot');

  const cloneHostCheck = detectSavedOrClonedEnvironment({
    protocol: 'https:',
    hostname: 'stolen-mirror.example.com',
    protectSource: true,
    runtimeSealVerified: false,
  });
  assert.equal(cloneHostCheck.blocked, true);
  assert.equal(cloneHostCheck.reason, 'unauthorized_host');

  const verifiedCustomServer = detectSavedOrClonedEnvironment({
    protocol: 'https:',
    hostname: 'my-real-lux.example.com',
    protectSource: true,
    runtimeSealVerified: true,
  });
  assert.equal(verifiedCustomServer.blocked, false);

  const allowedPortal = detectSavedOrClonedEnvironment({
    protocol: 'https:',
    hostname: 'lux-portal.web.app',
    protectSource: true,
    runtimeSealVerified: false,
  });
  assert.equal(allowedPortal.blocked, false);
});

test('isScraperUserAgent and isAllowedOriginHeader block clone rippers and foreign origins', () => {
  assert.equal(isScraperUserAgent('HTTrack 3.0x'), true);
  assert.equal(isScraperUserAgent('Mozilla/5.0 Chrome/126.0.0.0 Safari/537.36'), false);

  assert.equal(isAllowedOriginHeader('https://evil-clone.netlify.app', 'lux-app.run.app'), false);
  assert.equal(isAllowedOriginHeader('https://lux-app.run.app', 'lux-app.run.app'), true);
  assert.equal(isAllowedOriginHeader('https://cdn.jsdelivr.net', 'lux-app.run.app'), true);
});

test('vite.config.ts disables sourcemaps and server.ts enforces anti-save and secret protections', () => {
  const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
  assert.match(viteCfg, /sourcemap:\s*false/);

  const srv = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.match(srv, /rawPath\.startsWith\('\/\.env'\)/);
  assert.match(srv, /rawPath\.startsWith\('\/\.lux-'\)/);
  assert.match(srv, /rawPath\.endsWith\('\.map'\)/);
  assert.match(srv, /\/api\/admin\/login/);
  assert.match(srv, /timingSafeEqual/);
  assert.match(srv, /isScraperUserAgent/);
  assert.match(srv, /isAllowedOriginHeader/);
  assert.match(srv, /runtimeSeal/);
  assert.match(srv, /no-store, no-cache, must-revalidate, private/);
});
