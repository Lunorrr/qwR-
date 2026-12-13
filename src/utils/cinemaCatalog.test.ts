import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfficialTrailerEmbedPath,
  buildTrailerSearchQuery,
  convertSrtToVtt,
  extractYouTubeTrailerIdFromHtml,
  hasForeignOnlyAudioTracks,
  mergeCinemaCatalogItems,
  normalizeCinemetaItem,
  normalizeImdbSuggestionItem,
  optimizeAmazonPosterUrl,
  preferEnglishAudioInMasterPlaylist,
  rewriteHlsPlaylistForRelay,
} from './cinemaCatalog';

test('normalizeCinemetaItem parses movie and series cleanly without Feature runtime filler', () => {
  const movie = normalizeCinemetaItem({
    imdb_id: 'tt0137523',
    moviedb_id: 550,
    name: 'Fight Club',
    year: 1999,
    imdbRating: '8.8',
    runtime: 'Feature',
    genres: ['Drama', 'Thriller'],
    description: 'An insomniac office worker forms an underground club.',
  });

  assert.ok(movie);
  assert.equal(movie.imdbId, 'tt0137523');
  assert.equal(movie.tmdbId, '550');
  assert.equal(movie.mediaType, 'movie');
  assert.equal(movie.runtime, '');
  assert.equal(movie.genre, 'Drama · Thriller');

  const series = normalizeCinemetaItem(
    {
      id: 'tt0903747',
      name: 'Breaking Bad',
      releaseInfo: '2008-2013',
      imdbRating: '9.5',
      genres: ['Crime', 'Drama'],
    },
    'series',
  );
  assert.ok(series);
  assert.equal(series.mediaType, 'series');
  assert.equal(series.year, '2008-2013');
});

test('normalizeImdbSuggestionItem filters non-video entries and handles TV series vs movies', () => {
  const film = normalizeImdbSuggestionItem({
    id: 'tt1375666',
    l: 'Inception',
    q: 'feature',
    qid: 'movie',
    s: 'Leonardo DiCaprio, Joseph Gordon-Levitt',
    y: 2010,
    i: {
      imageUrl: 'https://m.media-amazon.com/images/M/test._V1_.jpg',
    },
  });
  assert.ok(film);
  assert.equal(film.mediaType, 'movie');
  assert.equal(film.imdbId, 'tt1375666');
  assert.ok(film.posterUrl.includes('UX420'));

  const game = normalizeImdbSuggestionItem({
    id: 'tt9999999',
    l: 'Some Video Game',
    q: 'video game',
    qid: 'videoGame',
    y: 2024,
  });
  assert.equal(game, null);

  const show = normalizeImdbSuggestionItem({
    id: 'tt0944947',
    l: 'Game of Thrones',
    q: 'TV series',
    qid: 'tvSeries',
    y: 2011,
  });
  assert.ok(show);
  assert.equal(show.mediaType, 'series');
});

test('mergeCinemaCatalogItems deduplicates by imdbId and preserves richer metadata', () => {
  const a = normalizeImdbSuggestionItem({
    id: 'tt0137523',
    l: 'Fight Club',
    qid: 'movie',
    y: 1999,
  })!;
  const b = normalizeCinemetaItem({
    imdb_id: 'tt0137523',
    moviedb_id: 550,
    name: 'Fight Club',
    year: 1999,
    imdbRating: '8.8',
    genres: ['Drama'],
    description:
      'An insomniac office worker and a devil-may-care soap maker form an underground fight club.',
  })!;

  const merged = mergeCinemaCatalogItems([a], [b]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].tmdbId, '550');
  assert.equal(merged[0].rating, '8.8');
  assert.equal(
    merged[0].description,
    'An insomniac office worker and a devil-may-care soap maker form an underground fight club.',
  );
});

test('optimizeAmazonPosterUrl compacts oversized Amazon poster URLs', () => {
  assert.equal(
    optimizeAmazonPosterUrl('https://m.media-amazon.com/images/M/abc._V1_.jpg'),
    'https://m.media-amazon.com/images/M/abc._V1_UX420_.jpg',
  );
});

test('convertSrtToVtt strips cue numbers and converts commas to WebVTT dots', () => {
  const srt = `1\r\n00:00:01,500 --> 00:00:04,250\r\nHello world!\r\n\r\n2\r\n00:00:05,000 --> 00:00:07,000\r\nLine two`;
  const vtt = convertSrtToVtt(srt);
  assert.ok(vtt.startsWith('WEBVTT\n\n'));
  assert.ok(vtt.includes('00:00:01.500 --> 00:00:04.250'));
  assert.ok(!vtt.includes('\n1\n'));
  assert.ok(vtt.includes('Hello world!'));
});

test('rewriteHlsPlaylistForRelay rewrites variant, key, and jpg-disguised segment URIs to /api/cinema/hls', () => {
  const m3u8 = `#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="/k.key"\n#EXTINF:12.0,\nhttps://img.hscow.com/hls/78164859/720/s_0.jpg?t=123\n720p.m3u8`;
  const out = rewriteHlsPlaylistForRelay(m3u8, 'https://img1.hscow.com/hls/78164859/720/index.m3u8', 'https://player.vidzee.wtf/');
  assert.ok(out.includes('/api/cinema/hls?u=https%3A%2F%2Fimg1.hscow.com%2Fk.key'));
  assert.ok(out.includes('/api/cinema/hls?u=https%3A%2F%2Fimg.hscow.com%2Fhls%2F78164859%2F720%2Fs_0.jpg%3Ft%3D123'));
  assert.ok(out.includes('/api/cinema/hls?u=https%3A%2F%2Fimg1.hscow.com%2Fhls%2F78164859%2F720%2F720p.m3u8'));
});

test('hasForeignOnlyAudioTracks detects foreign-only manifests and preferEnglishAudioInMasterPlaylist forces English default', () => {
  const foreignOnly = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="Hindi",LANGUAGE="hi",DEFAULT=YES,AUTOSELECT=YES,URI="hi.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=1200000,AUDIO="aud"
720p.m3u8`;
  assert.equal(hasForeignOnlyAudioTracks(foreignOnly), true);

  const dualAudio = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="Spanish",LANGUAGE="es",DEFAULT=YES,AUTOSELECT=YES,URI="es.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="English",LANGUAGE="en",DEFAULT=NO,AUTOSELECT=NO,URI="en.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=1200000,AUDIO="aud"
720p.m3u8`;
  assert.equal(hasForeignOnlyAudioTracks(dualAudio), false);

  const normalized = preferEnglishAudioInMasterPlaylist(dualAudio);
  assert.ok(normalized.includes('NAME="Spanish",LANGUAGE="es",DEFAULT=NO,AUTOSELECT=NO'));
  assert.ok(normalized.includes('NAME="English",LANGUAGE="en",DEFAULT=YES,AUTOSELECT=YES'));

  const relayed = rewriteHlsPlaylistForRelay(
    dualAudio,
    'https://planetaryodyssey.xyz/hls/master.m3u8',
    'https://player.vidzee.wtf/',
  );
  assert.ok(relayed.includes('NAME="English",LANGUAGE="en",DEFAULT=YES,AUTOSELECT=YES'));
});

test('buildTrailerSearchQuery and extractYouTubeTrailerIdFromHtml prefer official non-Shorts trailers', () => {
  assert.equal(
    buildTrailerSearchQuery('Dune: Part Two', '2024', 'movie'),
    'Dune: Part Two 2024 official trailer',
  );
  assert.equal(
    buildTrailerSearchQuery('Severance', '2022–', 'series'),
    'Severance 2022 official series trailer',
  );

  const mockHtml = `
    "videoRenderer":{"videoId":"shorts99999","navigationEndpoint":{"commandMetadata":{"webCommandMetadata":{"url":"/shorts/shorts99999"}}},"title":{"runs":[{"text":"Movie Short Clip"}]}}
    "videoRenderer":{"videoId":"fanMade1234","title":{"runs":[{"text":"Fan Made Concept Trailer"}]}}
    "videoRenderer":{"videoId":"Way9Dexny3w","title":{"runs":[{"text":"Dune: Part Two | Official Trailer"}]}}
  `;
  assert.equal(extractYouTubeTrailerIdFromHtml(mockHtml), 'Way9Dexny3w');

  assert.equal(
    buildOfficialTrailerEmbedPath('Way9Dexny3w', true),
    '/gw/https/www.youtube-nocookie.com/embed/Way9Dexny3w?autoplay=1&rel=0&modestbranding=1',
  );
  assert.equal(buildOfficialTrailerEmbedPath('invalid id!', true), '');
});



