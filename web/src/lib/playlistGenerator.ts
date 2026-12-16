import { type GenreTag, type Song, getSongKey } from '@/types/song';
import {
  type ExpandedArtistSets,
  getExpandedArtistSets,
  getSongArtistMatchTier,
} from './artistClusters';

/**
 * Returns the true musical BPM of a song (`Math.round(raw_bpm)`).
 * Does NOT artificially double slow 80 BPM songs to 160 BPM or halve fast songs,
 * ensuring the song's actual perceived tempo matches the user's selected BPM.
 * Returns 0 when the song has no BPM at all (such songs never match a target BPM).
 */
export function getSongBpm(song: Song): number {
  const rawBpm = song.raw_bpm && !isNaN(song.raw_bpm) ? Math.round(song.raw_bpm) : 0;
  if (rawBpm > 0) return rawBpm;
  const runBpm = song.running_bpm && !isNaN(song.running_bpm) ? Math.round(song.running_bpm) : 0;
  if (runBpm > 0) return runBpm;
  return 0;
}

/**
 * Checks whether a song's true BPM strictly falls within `targetBpm ± 2`.
 */
export function isSongWithinTargetBpm(song: Song, targetBpm: number, tolerance = 2): boolean {
  const actualBpm = getSongBpm(song);
  if (actualBpm <= 0) return false;
  return Math.abs(actualBpm - targetBpm) <= tolerance;
}

/**
 * Returns the song's composite popularity score (0 ~ 100).
 * Combines Apple Music KR/Global streaming popularity, chart presence, and artist tier.
 */
export function getSongPopularityScore(song: Song): number {
  if (typeof song.popularity_score === 'number' && !isNaN(song.popularity_score)) {
    return song.popularity_score;
  }
  if (typeof song.running_score === 'number' && !isNaN(song.running_score)) {
    return song.running_score;
  }
  return 75;
}

/**
 * Popularity-Weighted Random Sampling (Efraimidis-Spirakis algorithm).
 * Strongly prioritizes high-popularity hit songs (top chart & artist signature tracks #1~#10)
 * while preserving natural variety when reshuffling.
 */
export function weightedShuffleByPopularity(songs: Song[]): Song[] {
  if (songs.length <= 1) return [...songs];

  const scored = songs.map((song) => {
    const pop = Math.max(20, Math.min(100, getSongPopularityScore(song)));
    const rank = song.artist_track_rank ?? 25;
    // Exponential weight favoring popular hit tracks (pop >= 85 and rank <= 10)
    const rankBoost = rank <= 3 ? 2.6 : rank <= 8 ? 1.9 : rank <= 15 ? 1.35 : 1.0;
    const weight = Math.pow(pop / 40, 4.5) * rankBoost;
    // Efraimidis-Spirakis key: u^(1/w) -> higher weight = key closer to 1.0
    const u = Math.max(1e-9, Math.random());
    const key = Math.pow(u, 1.0 / weight);
    return { song, key };
  });

  scored.sort((a, b) => b.key - a.key);
  return scored.map((item) => item.song);
}

/**
 * BPM Zone accent color: <=130 Green (#C4FF00), 131~160 Blue (#3B82F6), 161+ Red (#FF4B4B).
 */
export function getBpmZoneColor(bpm: number): string {
  if (bpm <= 130) return '#C4FF00';
  if (bpm <= 160) return '#3B82F6';
  return '#FF4B4B';
}

/**
 * Accessible text/icon variant of the BPM zone color (darkens neon lime on light backgrounds for WCAG AA).
 */
export function getReadableZoneColor(bpm: number, isDark: boolean): string {
  if (bpm <= 130) return isDark ? '#C4FF00' : '#4D7C0F';
  if (bpm <= 160) return isDark ? '#3B82F6' : '#2563EB';
  return isDark ? '#FF4B4B' : '#DC2626';
}

/**
 * Mandatory BPM Range Cover Image Rule:
 * 0 ~ 130 BPM (bpm <= 130): /logos/logo-green.png
 * 131 ~ 160 BPM (130 < bpm <= 160): /logos/logo-blue.png
 * 161+ BPM (bpm > 160): /logos/logo-red.png
 */
export function getPlaylistCoverUrl(bpm: number): string {
  if (bpm <= 130) {
    return '/logos/logo-green.png';
  } else if (bpm <= 160) {
    return '/logos/logo-blue.png';
  } else {
    return '/logos/logo-red.png';
  }
}

export function getBpmZoneLabel(bpm: number): { label: string; color: string } {
  if (bpm <= 130) {
    return { label: 'Green Zone (0~130 BPM)', color: 'text-lime-400 border-lime-400/40 bg-lime-400/10' };
  } else if (bpm <= 160) {
    return { label: 'Blue Zone (131~160 BPM)', color: 'text-blue-400 border-blue-400/40 bg-blue-400/10' };
  } else {
    return { label: 'Red Zone (161+ BPM)', color: 'text-red-400 border-red-400/40 bg-red-400/10' };
  }
}

/**
 * Generates a playlist strictly within `targetBpm ± 2`:
 * - Max quota per selected category:
 *   - 1 category: up to 30 tracks
 *   - 2 categories: up to 15 + 15 tracks
 *   - 3 categories: up to 10 + 10 + 10 tracks
 * - ONLY includes songs where `|BPM - targetBpm| <= 2`.
 * - When `preferredArtists` are provided:
 *   - Prioritizes Tier 1 (user's selected favorite artists), then Tier 2 (related artists in similarity cluster),
 *     then Tier 3 (other tracks in the selected genres) within `targetBpm ± 2`.
 * - Normalizes each returned song's `running_bpm` to its matched BPM in `[targetBpm - 2, targetBpm + 2]`
 *   so every badge displays the exact matched BPM.
 */
function orderByArtistPreference(songs: Song[], artistSets: ExpandedArtistSets | null): Song[] {
  if (!artistSets) return weightedShuffleByPopularity(songs);

  const tier1: Song[] = [];
  const tier2: Song[] = [];
  const tier3: Song[] = [];

  for (const s of songs) {
    const tier = getSongArtistMatchTier(s, artistSets);
    if (tier === 'selected') tier1.push(s);
    else if (tier === 'related') tier2.push(s);
    else tier3.push(s);
  }

  return [
    ...weightedShuffleByPopularity(tier1),
    ...weightedShuffleByPopularity(tier2),
    ...weightedShuffleByPopularity(tier3),
  ];
}

export function generatePlaylist(
  allSongs: Song[],
  targetBpm: number,
  selectedCategories: GenreTag[],
  preferredArtists: string[] = []
): Song[] {
  if (!allSongs.length || !selectedCategories.length) {
    return [];
  }

  const categoryQuota = Math.floor(30 / selectedCategories.length);
  const artistSets = preferredArtists.length > 0 ? getExpandedArtistSets(preferredArtists) : null;

  // Single pass over allSongs to bucket matches per selected category
  const buckets = new Map<GenreTag, Song[]>();
  for (const cat of selectedCategories) {
    buckets.set(cat, []);
  }
  for (const s of allSongs) {
    const bucket = buckets.get(s.genre_tag);
    if (bucket && isSongWithinTargetBpm(s, targetBpm, 2)) {
      bucket.push(s);
    }
  }

  const pickedSongs: Song[] = [];
  const pickedKeys = new Set<string>();

  for (const cat of selectedCategories) {
    const orderedPool = orderByArtistPreference(buckets.get(cat) || [], artistSets);
    let countForCat = 0;

    for (const s of orderedPool) {
      if (countForCat >= categoryQuota) break;
      const key = getSongKey(s);
      if (pickedKeys.has(key)) continue;

      pickedKeys.add(key);
      pickedSongs.push({ ...s, running_bpm: getSongBpm(s) });
      countForCat += 1;
    }
  }

  return orderByArtistPreference(pickedSongs, artistSets);
}

/**
 * Gets recommended songs from the selected categories strictly within `targetBpm ± 2`,
 * excluding songs currently in the playlist, and prioritizing preferred/related artists
 * and high-popularity tracks first.
 */
export function getRecommendedSongs(
  allSongs: Song[],
  targetBpm: number,
  selectedCategories: GenreTag[],
  playlistSongs: Song[],
  limit = 10,
  preferredArtists: string[] = []
): Song[] {
  const categorySet = new Set<GenreTag>(selectedCategories);
  const playlistKeySet = new Set(playlistSongs.map(getSongKey));
  const artistSets = preferredArtists.length > 0 ? getExpandedArtistSets(preferredArtists) : null;

  const eligible: Song[] = [];
  for (const s of allSongs) {
    if (
      categorySet.has(s.genre_tag) &&
      !playlistKeySet.has(getSongKey(s)) &&
      isSongWithinTargetBpm(s, targetBpm, 2)
    ) {
      eligible.push({ ...s, running_bpm: getSongBpm(s) });
    }
  }

  return orderByArtistPreference(eligible, artistSets).slice(0, limit);
}
