import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EXTERNAL_SERVER_ID,
  VIDEO_EMBED_SERVERS,
  buildServerTargetUrl,
  isGatewayPath,
  sanitizeExternalMediaId,
  toLuxGatewayUrl,
} from './mediaServers.ts';

test('DEFAULT_EXTERNAL_SERVER_ID defaults to vidzee-peak (vidzee.wtf) and always tunnels through /gw/ by default', () => {
  assert.equal(DEFAULT_EXTERNAL_SERVER_ID, 'vidzee-peak');
  const resolved = buildServerTargetUrl({
    serverId: DEFAULT_EXTERNAL_SERVER_ID,
    externalId: '550',
    mediaType: 'movie',
  });
  assert.equal(
    resolved.rawUrl,
    'https://player.vidzee.wtf/embed/movie/550?server=peak&lang=en',
  );
  assert.equal(
    resolved.frameUrl,
    '/gw/https/player.vidzee.wtf/embed/movie/550?server=peak&lang=en',
  );

  const tv = buildServerTargetUrl({
    serverId: DEFAULT_EXTERNAL_SERVER_ID,
    externalId: '1399',
    mediaType: 'tv',
    season: 2,
    episode: 5,
  });
  assert.equal(
    tv.rawUrl,
    'https://player.vidzee.wtf/embed/tv/1399/2/5?server=peak&lang=en',
  );
  assert.ok(tv.frameUrl?.startsWith('/gw/https/player.vidzee.wtf/'));
});

test('VIDEO_EMBED_SERVERS includes all verified working mirrors plus Direct and Archive', () => {
  const ids = new Set(VIDEO_EMBED_SERVERS.map((s) => s.id));
  for (const expectedId of [
    'vidzee-peak',
    'vidzee',
    'direct',
    'cinezo-live',
    'vidy-st',
    'vidsrc-to',
    'archive',
  ]) {
    assert.ok(ids.has(expectedId), `Expected server id ${expectedId} to be registered`);
  }
});

test('buildServerTargetUrl generates exact Movie & TV URLs for all external servers proxied via /gw/https/', () => {
  const cases: Array<{
    id: string;
    expectedMovie: string;
    expectedTv: string;
  }> = [
    {
      id: 'vidzee-peak',
      expectedMovie: 'https://player.vidzee.wtf/embed/movie/550?server=peak&lang=en',
      expectedTv: 'https://player.vidzee.wtf/embed/tv/1399/2/5?server=peak&lang=en',
    },
    {
      id: 'vidzee',
      expectedMovie: 'https://player.vidzee.wtf/embed/movie/550?lang=en',
      expectedTv: 'https://player.vidzee.wtf/embed/tv/1399/2/5?lang=en',
    },
    {
      id: 'cinezo-live',
      expectedMovie: 'https://player.cinezo.live/embed/movie/550',
      expectedTv: 'https://player.cinezo.live/embed/tv/1399/2/5',
    },
    {
      id: 'vidy-st',
      expectedMovie: 'https://www.vidy.st/movie/550?color=FFFFFF',
      expectedTv:
        'https://www.vidy.st/tv/1399/2/5?nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true&color=FFFFFF',
    },
    {
      id: 'vidsrc-to',
      expectedMovie: 'https://vidsrc.to/embed/movie/550?ds_lang=en',
      expectedTv: 'https://vidsrc.to/embed/tv/1399/2/5?ds_lang=en',
    },
  ];

  for (const c of cases) {
    const m = buildServerTargetUrl({
      serverId: c.id,
      externalId: '550',
      mediaType: 'movie',
    });
    assert.equal(m.rawUrl, c.expectedMovie, `${c.id} movie URL mismatch`);
    assert.ok(isGatewayPath(m.frameUrl), `${c.id} movie must proxy via /gw/`);

    const tv = buildServerTargetUrl({
      serverId: c.id,
      externalId: '1399',
      mediaType: 'tv',
      season: 2,
      episode: 5,
    });
    assert.equal(tv.rawUrl, c.expectedTv, `${c.id} TV URL mismatch`);
    assert.ok(isGatewayPath(tv.frameUrl), `${c.id} TV must proxy via /gw/`);
  }
});

test('toLuxGatewayUrl and isGatewayPath normalize archive/trailer URLs safely', () => {
  assert.equal(
    toLuxGatewayUrl('https://archive.org/embed/night_of_the_living_dead'),
    '/gw/https/archive.org/embed/night_of_the_living_dead',
  );
  assert.equal(
    toLuxGatewayUrl('/gw/https/player.vidzee.wtf/embed/movie/550'),
    '/gw/https/player.vidzee.wtf/embed/movie/550',
  );
  assert.equal(isGatewayPath('/gw/https/player.vidzee.wtf/test'), true);
  assert.equal(isGatewayPath('https://player.vidzee.wtf/test'), false);
  assert.equal(toLuxGatewayUrl('javascript:alert(1)'), '');
});

test('sanitizeExternalMediaId strips unsafe characters', () => {
  assert.equal(sanitizeExternalMediaId('  tt12345/?<script> '), 'tt12345script');
  assert.equal(sanitizeExternalMediaId('550'), '550');
});
