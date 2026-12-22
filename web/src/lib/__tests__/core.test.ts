import assert from 'node:assert/strict';
import test from 'node:test';
import { type Song, getSizedCoverUrl, getSongKey } from '../../types/song';
import {
  getExpandedArtistSets,
  getSongArtistMatchTier,
  normalizeArtistKey,
} from '../artistClusters';
import {
  generatePlaylist,
  getBpmZoneColor,
  getReadableZoneColor,
  getRecommendedSongs,
  getSongBpm,
} from '../playlistGenerator';
import { escapeCsv, getAppleMusicUrl, getMelonUrl, getShareableUrl } from '../platformExport';
import { isFirebaseAnalyticsConfigured, trackEvent, trackPageView } from '../analytics';
import {
  packCompactSong,
  parseFirestoreChunkDocument,
  unpackCompactSong,
} from '../firestoreSongs';

function makeSong(overrides: Partial<Song>): Song {
  return {
    title: 'Track',
    artist: 'Unknown',
    normalized_key: '',
    album: null,
    cover_url: null,
    duration_sec: 200,
    genre_tag: 'band',
    raw_bpm: 160,
    running_bpm: 160,
    cadence_mode: 'native',
    deezer_bpm: null,
    beat_clarity: 1,
    beat_salience: 1,
    timing_stability: 1,
    energy_rms: 0.1,
    running_score: 80,
    popularity_score: 80,
    preview_url: null,
    ...overrides,
  };
}

test('getSongKey falls back safely when normalized_key is empty', () => {
  const s1 = makeSong({ title: 'A', artist: 'B', normalized_key: '' });
  const s2 = makeSong({ title: 'A', artist: 'C', normalized_key: '' });
  assert.notEqual(getSongKey(s1), getSongKey(s2));
  assert.equal(getSongKey(makeSong({ normalized_key: 'k1' })), 'k1');
});

test('getSizedCoverUrl resizes Apple mzstatic URLs and preserves others', () => {
  assert.equal(
    getSizedCoverUrl('https://is1-ssl.mzstatic.com/image/thumb/a/b/600x600bb.jpg', 100),
    'https://is1-ssl.mzstatic.com/image/thumb/a/b/100x100bb.jpg'
  );
  assert.equal(
    getSizedCoverUrl('https://cdnimg.melon.co.kr/cm2/album/images/120.jpg', 100),
    'https://cdnimg.melon.co.kr/cm2/album/images/120.jpg'
  );
  assert.equal(getSizedCoverUrl('/logos/logo-green.png', 200), '/logos/logo-green.png');
});

test('getBpmZoneColor and getReadableZoneColor match zone boundaries and light-mode contrast', () => {
  assert.equal(getBpmZoneColor(120), '#C4FF00');
  assert.equal(getBpmZoneColor(130), '#C4FF00');
  assert.equal(getBpmZoneColor(131), '#3B82F6');
  assert.equal(getBpmZoneColor(160), '#3B82F6');
  assert.equal(getBpmZoneColor(161), '#FF4B4B');
  assert.equal(getReadableZoneColor(120, false), '#4D7C0F');
  assert.equal(getReadableZoneColor(120, true), '#C4FF00');
  assert.equal(getReadableZoneColor(160, false), '#2563EB');
  assert.equal(getReadableZoneColor(160, true), '#3B82F6');
  assert.equal(getReadableZoneColor(170, false), '#DC2626');
  assert.equal(getReadableZoneColor(170, true), '#FF4B4B');
});

test('artist matching matches identically with array and precomputed sets (including aliases & reverse cluster)', () => {
  assert.equal(normalizeArtistKey('데이식스'), 'DAY6');
  assert.equal(normalizeArtistKey('Red Velvet'), '레드벨벳');

  const sets = getExpandedArtistSets(['데이식스']);
  assert.ok(sets.selectedSet.has('DAY6'));
  assert.ok(sets.relatedSet.has('QWER')); // direct & bidirectional neighbor

  const keytalkSets = getExpandedArtistSets(['KEYTALK']);
  assert.ok(keytalkSets.relatedSet.has('UNISON SQUARE GARDEN'));

  const favSong = makeSong({ artist: 'DAY6', normalized_key: 'd1' });
  const relSong = makeSong({ artist: 'QWER', normalized_key: 'q1' });
  const otherSong = makeSong({ artist: 'Mozart', normalized_key: 'm1' });

  for (const s of [favSong, relSong, otherSong]) {
    assert.equal(
      getSongArtistMatchTier(s, ['데이식스']),
      getSongArtistMatchTier(s, sets)
    );
  }
  assert.equal(getSongArtistMatchTier(favSong, sets), 'selected');
  assert.equal(getSongArtistMatchTier(relSong, sets), 'related');
  assert.equal(getSongArtistMatchTier(otherSong, sets), null);
});

test('generatePlaylist enforces BPM ±2, category quotas, and artist preference order', () => {
  const pool: Song[] = [
    makeSong({ normalized_key: 'fav', artist: 'DAY6', genre_tag: 'band', raw_bpm: 160 }),
    makeSong({ normalized_key: 'rel', artist: 'QWER', genre_tag: 'band', raw_bpm: 162 }),
    makeSong({ normalized_key: 'other', artist: 'IndieBand', genre_tag: 'band', raw_bpm: 158 }),
    makeSong({ normalized_key: 'out-of-range', artist: 'DAY6', genre_tag: 'band', raw_bpm: 170 }),
    makeSong({ normalized_key: 'rock1', artist: 'Oasis', genre_tag: 'rock', raw_bpm: 160 }),
  ];

  const playlist = generatePlaylist(pool, 160, ['band', 'rock'], ['DAY6']);
  const keys = playlist.map(getSongKey);

  assert.equal(keys.includes('out-of-range'), false);
  assert.equal(keys.length, 4);
  assert.equal(keys[0], 'fav');
  assert.equal(keys[1], 'rel');
  assert.ok(playlist.every((s) => Math.abs(getSongBpm(s) - 160) <= 2));

  const recs = getRecommendedSongs(pool, 160, ['band', 'rock'], playlist.slice(0, 2), 5, ['DAY6']);
  assert.equal(recs.length, 2);
  assert.ok(recs.every((s) => !['fav', 'rel'].includes(getSongKey(s))));
});

test('getShareableUrl targets /playlist route', () => {
  assert.equal(
    getShareableUrl(165, ['hiphop', 'rock']),
    'https://pulserun.app/playlist?bpm=165&cats=hiphop%2Crock'
  );
});

test('export sanitizers neutralize CSV formulas and non-numeric track IDs', () => {
  assert.equal(escapeCsv('=cmd|"/C calc"!A0'), `"'=cmd|""/C calc""!A0"`);
  assert.equal(escapeCsv('+1234'), `'+1234`);
  assert.equal(escapeCsv('Normal Track'), 'Normal Track');

  const poisoned = makeSong({
    artist: 'DAY6',
    title: 'Test',
    melon_song_id: '12345&evil=1' as unknown as number,
    itunes_track_id: 987654,
  });
  assert.ok(getMelonUrl(poisoned).includes('/search/total/index.htm?q='));
  assert.equal(getAppleMusicUrl(poisoned), 'https://music.apple.com/kr/song/987654');
});

test('Firebase Analytics config guard and SSR no-op safety', () => {
  assert.equal(isFirebaseAnalyticsConfigured({}), false);
  assert.equal(
    isFirebaseAnalyticsConfigured({ apiKey: 'k', projectId: 'p', appId: 'a' }),
    false
  );
  assert.equal(
    isFirebaseAnalyticsConfigured({
      apiKey: 'k',
      projectId: 'p',
      appId: 'a',
      measurementId: 'G-TEST',
    }),
    true
  );
  // Must safely no-op in Node/SSR environment without throwing
  assert.doesNotThrow(() => trackPageView('/bpm'));
  assert.doesNotThrow(() => trackEvent('generate_playlist', { bpm: 160 }));
});

test('Firestore compact song pack/unpack and chunk parsing roundtrip cleanly', () => {
  const original = makeSong({
    normalized_key: 'day6::time',
    title: '한 페이지가 될 수 있게',
    title_ko: '한 페이지가 될 수 있게',
    title_en: 'Time of Our Life',
    artist: 'DAY6',
    artist_ko: '데이식스',
    artist_en: 'DAY6',
    genre_tag: 'band',
    raw_bpm: 175,
    running_bpm: 175,
    popularity_score: 96,
    artist_track_rank: 1,
    itunes_track_id: 1472925824,
    melon_song_id: 31927275,
  });

  const packed = packCompactSong(original);
  assert.equal(packed.tk, undefined); // omitted when identical to title
  assert.equal(packed.te, 'Time of Our Life');
  assert.equal(packed.ak, '데이식스');

  const unpacked = unpackCompactSong(packed);
  assert.equal(unpacked.title_en, 'Time of Our Life');
  assert.equal(unpacked.artist_ko, '데이식스');
  assert.equal(unpacked.raw_bpm, 175);
  assert.equal(unpacked.itunes_track_id, 1472925824);
  assert.equal(unpacked.melon_song_id, 31927275);

  const parsed = parseFirestoreChunkDocument({
    fields: { payload: { stringValue: JSON.stringify([packed]) } },
  });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].normalized_key, 'day6::time');
  assert.deepEqual(parseFirestoreChunkDocument(null), []);
});
