import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { SavedPlaylist, Song, GenreTag } from '@/types/song';
import { getSongBpm } from '@/lib/playlistGenerator';
import { fetchTopSongsFromFirestore } from '@/lib/firestoreSongs';
import {
  incrementFirestorePlaylistLikes,
  listFirestorePlaylists,
  saveFirestorePlaylist,
} from '@/lib/firestorePlaylists';

let memoryPlaylistsCache: SavedPlaylist[] | null = null;
let memoryPlaylistsFetchedAt = 0;
const PLAYLIST_CACHE_TTL_MS = 30_000;

const VALID_GENRES = new Set<GenreTag>(['band', 'kpop', 'rock', 'hiphop', 'edm', 'pop', 'jpop']);
const TRUSTED_MEDIA_HOST_RE = /(?:^|\.)(?:mzstatic\.com|deezer\.com|apple\.com)$/i;
const MAX_POST_BODY_BYTES = 64 * 1024;
const MAX_SONGS_PER_PLAYLIST = 50;
const MAX_STORED_PLAYLISTS = 100;

function isSameOriginMutation(req: NextRequest): boolean {
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return true;
}

function sanitizeMediaUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.length === 0 || url.length > 512) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    if (!TRUSTED_MEDIA_HOST_RE.test(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeNumericId(val: unknown): number | null {
  if (typeof val === 'number' && Number.isInteger(val) && val > 0) return val;
  if (typeof val === 'string' && /^\d{1,20}$/.test(val)) return Number(val);
  return null;
}

function sanitizeSubmittedSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const title = typeof s.title === 'string' ? s.title.trim().slice(0, 120) : '';
  const artist = typeof s.artist === 'string' ? s.artist.trim().slice(0, 100) : '';
  if (!title || !artist) return null;

  const genre = VALID_GENRES.has(s.genre_tag as GenreTag) ? (s.genre_tag as GenreTag) : 'pop';
  const rawBpm = typeof s.raw_bpm === 'number' && Number.isFinite(s.raw_bpm) ? Math.min(250, Math.max(0, s.raw_bpm)) : 0;
  const runBpm = typeof s.running_bpm === 'number' && Number.isFinite(s.running_bpm) ? Math.min(250, Math.max(0, Math.round(s.running_bpm))) : Math.round(rawBpm);
  const duration = typeof s.duration_sec === 'number' && Number.isFinite(s.duration_sec) ? Math.min(1800, Math.max(0, Math.round(s.duration_sec))) : 210;

  return {
    title,
    artist,
    title_ko: typeof s.title_ko === 'string' ? s.title_ko.trim().slice(0, 120) : title,
    title_en: typeof s.title_en === 'string' ? s.title_en.trim().slice(0, 120) : title,
    artist_ko: typeof s.artist_ko === 'string' ? s.artist_ko.trim().slice(0, 100) : artist,
    artist_en: typeof s.artist_en === 'string' ? s.artist_en.trim().slice(0, 100) : artist,
    normalized_key:
      typeof s.normalized_key === 'string' && s.normalized_key.trim()
        ? s.normalized_key.trim().slice(0, 160)
        : `${title}::${artist}`.slice(0, 160),
    album: typeof s.album === 'string' ? s.album.trim().slice(0, 120) : null,
    cover_url: sanitizeMediaUrl(s.cover_url),
    duration_sec: duration,
    genre_tag: genre,
    raw_bpm: rawBpm,
    running_bpm: runBpm,
    cadence_mode: 'native',
    deezer_bpm: null,
    beat_clarity: 1,
    beat_salience: 1,
    timing_stability: 1,
    energy_rms: 0.1,
    running_score: typeof s.running_score === 'number' && Number.isFinite(s.running_score) ? Math.min(100, Math.max(0, s.running_score)) : 75,
    popularity_score: typeof s.popularity_score === 'number' && Number.isFinite(s.popularity_score) ? Math.min(100, Math.max(0, s.popularity_score)) : undefined,
    preview_url: sanitizeMediaUrl(s.preview_url),
    itunes_track_id: sanitizeNumericId(s.itunes_track_id),
    melon_song_id: sanitizeNumericId(s.melon_song_id),
    bugs_track_id: sanitizeNumericId(s.bugs_track_id),
  };
}

function getPlaylistsFilePaths(): { primary: string; candidates: string[] } {
  // Never write user-submitted runtime data into public/ (avoids static exposure bypassing middleware)
  const runtimePath = '/tmp/pulse_playlists.json';
  const candidates = [
    runtimePath,
    path.resolve(process.cwd(), 'public/data/playlists.json'),
    path.resolve(process.cwd(), 'web/public/data/playlists.json'),
  ];
  return { primary: runtimePath, candidates };
}

function loadSongsFromLocal(): Song[] {
  const songCandidates = [
    path.resolve(process.cwd(), 'public/data/songs.json'),
    path.resolve(process.cwd(), 'web/public/data/songs.json'),
    path.resolve(process.cwd(), '../crawler/data/songs.json'),
  ];
  for (const p of songCandidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as Song[];
        }
      }
    } catch {
      // ignore and try next
    }
  }
  return [];
}

async function loadStarterSongsPool(): Promise<Song[]> {
  const local = loadSongsFromLocal();
  if (local.length > 0) return local;

  // On Vercel where songs.json is gitignored, read top-popularity chunk_000 (1 Firestore read)
  try {
    return await fetchTopSongsFromFirestore();
  } catch (err) {
    console.warn('Could not fetch starter songs from Firestore:', err);
  }
  return [];
}

function generateStarterPlaylists(allSongs: Song[]): SavedPlaylist[] {
  const pickSongs = (targetBpm: number, cats: GenreTag[], count = 20): Song[] => {
    const eligible = allSongs.filter(
      (s) => cats.includes(s.genre_tag) && Math.abs(getSongBpm(s) - targetBpm) <= 2
    );
    return eligible.slice(0, count).map((s) => ({
      ...s,
      running_bpm: getSongBpm(s),
    }));
  };

  return [
    {
      id: 'pl-starter-1',
      name: '120 BPM 한강 밤산책 조깅',
      author: '새벽러너 수진',
      bpm: 120,
      categories: ['band', 'kpop'],
      songs: pickSongs(120, ['band', 'kpop'], 20),
      likes: 128,
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    },
    {
      id: 'pl-starter-2',
      name: '130 BPM 가벼운 아침 조깅',
      author: '런린이 민수',
      bpm: 130,
      categories: ['kpop', 'band'],
      songs: pickSongs(130, ['kpop', 'band'], 20),
      likes: 94,
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
    {
      id: 'pl-starter-3',
      name: '145 BPM 퇴근길 빌드업 러닝',
      author: '마라토너 지훈',
      bpm: 145,
      categories: ['hiphop', 'kpop'],
      songs: pickSongs(145, ['hiphop', 'kpop'], 20),
      likes: 215,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: 'pl-starter-4',
      name: '160 BPM 밴드 질주 케이던스',
      author: '홍대 러닝크루',
      bpm: 160,
      categories: ['band', 'rock'],
      songs: pickSongs(160, ['band', 'rock'], 24),
      likes: 342,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'pl-starter-5',
      name: '170 BPM 불금 인터벌 스프린트',
      author: '인터벌 킬러',
      bpm: 170,
      categories: ['rock', 'hiphop'],
      songs: pickSongs(170, ['rock', 'hiphop'], 24),
      likes: 176,
      createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    },
    {
      id: 'pl-starter-6',
      name: '175 BPM 한계돌파 락&밴드',
      author: '케이던스 마스터',
      bpm: 175,
      categories: ['rock', 'band'],
      songs: pickSongs(175, ['rock', 'band'], 20),
      likes: 289,
      createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    },
  ];
}

async function readPlaylists(bypassCache = false): Promise<SavedPlaylist[]> {
  if (
    !bypassCache &&
    memoryPlaylistsCache &&
    Date.now() - memoryPlaylistsFetchedAt < PLAYLIST_CACHE_TTL_MS &&
    memoryPlaylistsCache.some((p) => p.songs && p.songs.length > 0)
  ) {
    return memoryPlaylistsCache;
  }

  // Primary: Firestore `community_playlists`
  const remote = await listFirestorePlaylists(MAX_STORED_PLAYLISTS);
  if (remote && remote.length > 0) {
    memoryPlaylistsCache = remote;
    memoryPlaylistsFetchedAt = Date.now();
    return remote;
  }

  // Fallback: local /tmp or bundled playlists.json
  const { candidates } = getPlaylistsFilePaths();
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.some((pl: SavedPlaylist) => Array.isArray(pl.songs) && pl.songs.length > 0)
        ) {
          memoryPlaylistsCache = parsed as SavedPlaylist[];
          memoryPlaylistsFetchedAt = Date.now();
          return memoryPlaylistsCache;
        }
      }
    } catch {
      // ignore and try next
    }
  }

  // Generate starters if nothing exists yet
  const songs = await loadStarterSongsPool();
  const starters = generateStarterPlaylists(songs);
  writeLocalPlaylists(starters);
  return starters;
}

function writeLocalPlaylists(playlists: SavedPlaylist[]): void {
  const capped = playlists.slice(0, MAX_STORED_PLAYLISTS);
  memoryPlaylistsCache = capped;
  memoryPlaylistsFetchedAt = Date.now();

  const { primary } = getPlaylistsFilePaths();
  try {
    fs.writeFileSync(primary, JSON.stringify(capped), 'utf-8');
  } catch {
    // In-memory cache still holds the updated playlists
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bpm = searchParams.get('bpm') ? Number(searchParams.get('bpm')) : null;
    const category = searchParams.get('category');

    let playlists = await readPlaylists();

    if (bpm) {
      playlists = playlists.filter((p) => Math.abs(p.bpm - bpm) <= 5);
    }
    if (category && category !== 'all') {
      playlists = playlists.filter((p) => p.categories.includes(category as GenreTag));
    }

    return NextResponse.json(
      {
        playlists,
        total: playlists.length,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    console.error('Error fetching playlists:', err);
    return NextResponse.json({ error: 'Failed to fetch playlists' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_POST_BODY_BYTES) {
      return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    }

    const rawText = await request.text();
    if (rawText.length > MAX_POST_BODY_BYTES) {
      return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { name, author, bpm, categories, songs } = body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Playlist name is required' }, { status: 400 });
    }
    if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm < 60 || bpm > 220) {
      return NextResponse.json({ error: 'Valid BPM (60-220) is required' }, { status: 400 });
    }
    if (!Array.isArray(songs) || songs.length === 0 || songs.length > MAX_SONGS_PER_PLAYLIST) {
      return NextResponse.json(
        { error: `Songs array (1-${MAX_SONGS_PER_PLAYLIST}) is required` },
        { status: 400 }
      );
    }

    const cleanSongs = songs
      .map(sanitizeSubmittedSong)
      .filter((s): s is Song => s !== null);
    if (cleanSongs.length === 0) {
      return NextResponse.json({ error: 'No valid songs provided' }, { status: 400 });
    }

    const cleanCategories = Array.isArray(categories)
      ? categories.filter((c): c is GenreTag => VALID_GENRES.has(c as GenreTag)).slice(0, 3)
      : [];

    const newPlaylist: SavedPlaylist = {
      id: `pl-${Date.now()}`,
      name: name.trim().slice(0, 80),
      author: (typeof author === 'string' && author.trim().slice(0, 40)) || 'PULSE 러너',
      bpm: Math.round(bpm),
      categories: cleanCategories.length > 0 ? cleanCategories : ['band', 'rock'],
      songs: cleanSongs,
      likes: 1,
      createdAt: new Date().toISOString(),
    };

    const currentPlaylists = await readPlaylists(true);
    const updatedPlaylists = [newPlaylist, ...currentPlaylists].slice(0, MAX_STORED_PLAYLISTS);
    writeLocalPlaylists(updatedPlaylists);

    try {
      await saveFirestorePlaylist(newPlaylist);
    } catch (fsErr) {
      console.warn('Firestore playlist write failed (kept local cache):', fsErr);
    }

    return NextResponse.json({
      playlist: newPlaylist,
      total: updatedPlaylists.length,
    });
  } catch (err) {
    console.error('Error creating playlist:', err);
    return NextResponse.json({ error: 'Failed to save playlist' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const { id } = body;

    if (!id || typeof id !== 'string' || id.length > 64 || !/^[A-Za-z0-9_-]+$/.test(id)) {
      return NextResponse.json({ error: 'Valid playlist id is required' }, { status: 400 });
    }

    // Try atomic Firestore increment first when Service Account is configured
    let remoteLikes: number | null = null;
    try {
      remoteLikes = await incrementFirestorePlaylistLikes(id);
    } catch (fsErr) {
      console.warn('Firestore atomic like increment failed:', fsErr);
    }

    if (remoteLikes !== null && remoteLikes >= 0) {
      if (memoryPlaylistsCache) {
        memoryPlaylistsCache = memoryPlaylistsCache.map((p) =>
          p.id === id ? { ...p, likes: remoteLikes } : p
        );
      }
      return NextResponse.json({
        success: true,
        id,
        likes: remoteLikes,
      });
    }

    const playlists = await readPlaylists();
    let updatedLikes = 0;
    let found = false;

    const updated = playlists.map((p) => {
      if (p.id === id) {
        found = true;
        updatedLikes = (p.likes || 0) + 1;
        return { ...p, likes: updatedLikes };
      }
      return p;
    });

    if (!found) {
      return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
    }

    writeLocalPlaylists(updated);

    return NextResponse.json({
      success: true,
      id,
      likes: updatedLikes,
    });
  } catch (err) {
    console.error('Error updating playlist likes:', err);
    return NextResponse.json({ error: 'Failed to update likes' }, { status: 500 });
  }
}
