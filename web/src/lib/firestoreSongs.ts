import type { GenreTag, Song } from '@/types/song';
import { getFirebaseConfig, getFirestoreRestBase } from './firebase';

/**
 * Compact wire format stored inside Firestore `song_chunks/chunk_NNN` documents.
 * Packing ~1,400 songs per JSON payload reduces 22,000+ songs to ~16 Firestore reads total.
 */
export interface CompactSong {
  t: string;
  a: string;
  tk?: string;
  te?: string;
  ak?: string;
  ae?: string;
  k: string;
  al?: string;
  c?: string;
  d?: number;
  g: GenreTag;
  rb: number;
  mb?: number;
  rs?: number;
  p?: number;
  rk?: number;
  pr?: string;
  it?: number;
  ms?: number;
  bs?: number;
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
}

interface FirestoreDocResponse {
  fields?: Record<string, FirestoreFieldValue>;
}

export function packCompactSong(song: Song): CompactSong {
  const out: CompactSong = {
    t: song.title,
    a: song.artist,
    k: song.normalized_key || `${song.title}::${song.artist}`,
    g: song.genre_tag,
    rb: Math.round(song.raw_bpm || song.running_bpm || 0),
  };

  if (song.title_ko && song.title_ko !== song.title) out.tk = song.title_ko;
  if (song.title_en && song.title_en !== song.title) out.te = song.title_en;
  if (song.artist_ko && song.artist_ko !== song.artist) out.ak = song.artist_ko;
  if (song.artist_en && song.artist_en !== song.artist) out.ae = song.artist_en;
  if (song.album) out.al = song.album;
  if (song.cover_url) out.c = song.cover_url;
  if (song.duration_sec) out.d = Math.round(song.duration_sec);
  if (song.running_bpm && Math.round(song.running_bpm) !== out.rb) {
    out.mb = Math.round(song.running_bpm);
  }
  if (typeof song.running_score === 'number' && Math.round(song.running_score) !== 75) {
    out.rs = Math.round(song.running_score);
  }
  if (typeof song.popularity_score === 'number') out.p = Math.round(song.popularity_score);
  if (typeof song.artist_track_rank === 'number') out.rk = song.artist_track_rank;
  if (song.preview_url) out.pr = song.preview_url;
  if (typeof song.itunes_track_id === 'number') out.it = song.itunes_track_id;
  if (typeof song.melon_song_id === 'number') out.ms = song.melon_song_id;
  if (typeof song.bugs_track_id === 'number') out.bs = song.bugs_track_id;

  return out;
}

export function unpackCompactSong(raw: CompactSong): Song {
  const runningScore = raw.rs ?? 75;
  return {
    title: raw.t,
    artist: raw.a,
    title_ko: raw.tk || raw.t,
    title_en: raw.te || raw.t,
    artist_ko: raw.ak || raw.a,
    artist_en: raw.ae || raw.a,
    normalized_key: raw.k,
    album: raw.al ?? null,
    cover_url: raw.c ?? null,
    duration_sec: raw.d ?? 0,
    genre_tag: raw.g,
    raw_bpm: raw.rb ?? 0,
    running_bpm: raw.mb ?? raw.rb ?? 0,
    cadence_mode: 'native',
    deezer_bpm: null,
    beat_clarity: 1,
    beat_salience: 1,
    timing_stability: 1,
    energy_rms: 0.1,
    running_score: runningScore,
    popularity_score: raw.p ?? runningScore,
    artist_track_rank: raw.rk,
    preview_url: raw.pr ?? null,
    itunes_track_id: raw.it ?? null,
    melon_song_id: raw.ms ?? null,
    bugs_track_id: raw.bs ?? null,
    source: 'firestore',
  };
}

export function parseFirestoreChunkDocument(doc: FirestoreDocResponse | null): Song[] {
  const payload = doc?.fields?.payload?.stringValue;
  if (!payload) return [];
  try {
    const parsed = JSON.parse(payload);
    if (!Array.isArray(parsed)) return [];
    return (parsed as CompactSong[]).map(unpackCompactSong);
  } catch {
    return [];
  }
}

let clientSongsCache: Song[] | null = null;
let clientFetchPromise: Promise<Song[]> | null = null;

const IDB_NAME = 'pulse_songs_cache_db';
const IDB_STORE = 'songs_store';
const IDB_KEY = 'all_songs_firestore_v1';
const IDB_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours cache TTL
const SESSION_TOP_SONGS_KEY = 'pulse_top_songs_v2';

interface CachedSongsEntry {
  timestamp: number;
  version?: number;
  songs: Song[];
}

function readSongsFromIndexedDB(): Promise<CachedSongsEntry | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const openReq = window.indexedDB.open(IDB_NAME, 1);
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      openReq.onsuccess = () => {
        const db = openReq.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(IDB_KEY);
          getReq.onsuccess = () => resolve((getReq.result as CachedSongsEntry) || null);
          getReq.onerror = () => resolve(null);
          tx.oncomplete = () => db.close();
          tx.onerror = () => db.close();
          tx.onabort = () => db.close();
        } catch {
          db.close();
          resolve(null);
        }
      };
      openReq.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeSongsToIndexedDB(songs: Song[], version?: number): void {
  if (typeof window === 'undefined' || !('indexedDB' in window) || songs.length === 0) {
    return;
  }
  try {
    const openReq = window.indexedDB.open(IDB_NAME, 1);
    openReq.onupgradeneeded = () => {
      const db = openReq.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    openReq.onsuccess = () => {
      const db = openReq.result;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const entry: CachedSongsEntry = { timestamp: Date.now(), version, songs };
        store.put(entry, IDB_KEY);
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
        tx.onabort = () => db.close();
      } catch {
        db.close();
      }
    };
  } catch {
    // ignore storage errors
  }
}

export function getInstantCachedSongs(): Song[] {
  if (clientSongsCache && clientSongsCache.length > 0) {
    return clientSongsCache;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(SESSION_TOP_SONGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as Song[];
        }
      }
    } catch {
      // ignore
    }
  }
  return [];
}

function saveTopSongsSnapshot(songs: Song[]): void {
  if (typeof window === 'undefined' || songs.length === 0) return;
  try {
    const LIMIT = 120;
    const top: { song: Song; score: number }[] = [];
    for (let i = 0; i < songs.length; i++) {
      const song = songs[i];
      const score = song.popularity_score || song.running_score || 0;
      if (top.length < LIMIT) {
        top.push({ song, score });
        if (top.length === LIMIT) top.sort((a, b) => b.score - a.score);
      } else if (score > top[LIMIT - 1].score) {
        top[LIMIT - 1] = { song, score };
        for (let j = LIMIT - 1; j > 0 && top[j].score > top[j - 1].score; j--) {
          [top[j], top[j - 1]] = [top[j - 1], top[j]];
        }
      }
    }
    if (top.length < LIMIT) top.sort((a, b) => b.score - a.score);
    localStorage.setItem(SESSION_TOP_SONGS_KEY, JSON.stringify(top.map((item) => item.song)));
  } catch {
    // ignore quota errors
  }
}

async function fetchFirestoreDoc(docPath: string): Promise<FirestoreDocResponse | null> {
  const config = getFirebaseConfig();
  if (!config.projectId || !config.apiKey) return null;

  const base = getFirestoreRestBase(config);
  const url = `${base}/${docPath}?key=${encodeURIComponent(config.apiKey)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    cache: typeof window !== 'undefined' ? 'force-cache' : 'no-store',
  });
  if (!res.ok) return null;
  return (await res.json()) as FirestoreDocResponse;
}

function chunkDocId(index: number): string {
  return `chunk_${String(index).padStart(3, '0')}`;
}

/**
 * Fetches only the highest-popularity chunk (`chunk_000`) — 1 single Firestore read.
 * Used by `/api/playlists` to seed starter playlists without pulling the full catalog.
 */
export async function fetchTopSongsFromFirestore(): Promise<Song[]> {
  try {
    const doc = await fetchFirestoreDoc(`song_chunks/${chunkDocId(0)}`);
    return parseFirestoreChunkDocument(doc);
  } catch {
    return [];
  }
}

/**
 * Fetches the full song catalog from Firestore `song_chunks` (~16 doc reads total),
 * backed by a 3-tier cache (in-memory -> localStorage top-120 -> IndexedDB 24h full cache).
 */
export async function fetchAllSongsFromFirestore(
  onProgress?: (partialSongs: Song[]) => void
): Promise<Song[]> {
  if (typeof window !== 'undefined' && clientSongsCache && clientSongsCache.length > 0) {
    onProgress?.(clientSongsCache);
    return clientSongsCache;
  }

  if (typeof window !== 'undefined' && onProgress) {
    const instant = getInstantCachedSongs();
    if (instant.length > 0) {
      onProgress(instant);
    }
  }

  if (typeof window !== 'undefined') {
    const idbCached = await readSongsFromIndexedDB();
    if (idbCached && Array.isArray(idbCached.songs) && idbCached.songs.length > 1000) {
      clientSongsCache = idbCached.songs;
      onProgress?.(idbCached.songs);
      if (Date.now() - idbCached.timestamp < IDB_TTL_MS) {
        return idbCached.songs;
      }
    }
  }

  if (typeof window !== 'undefined' && clientFetchPromise) {
    const res = await clientFetchPromise;
    onProgress?.(res);
    return res;
  }

  const doFetch = async (): Promise<Song[]> => {
    // Wave 0: Fetch catalog metadata and top-popularity chunk_000 simultaneously (2 reads)
    const [metaDoc, chunk0Doc] = await Promise.all([
      fetchFirestoreDoc('song_chunks/meta'),
      fetchFirestoreDoc(`song_chunks/${chunkDocId(0)}`),
    ]);

    const chunk0Songs = parseFirestoreChunkDocument(chunk0Doc);
    if (chunk0Songs.length === 0) return [];

    if (onProgress && !clientSongsCache) {
      onProgress(chunk0Songs);
      saveTopSongsSnapshot(chunk0Songs);
    }

    const chunkCount = Math.min(
      64,
      Math.max(1, Number(metaDoc?.fields?.chunkCount?.integerValue || '1') || 1)
    );
    const version = Number(metaDoc?.fields?.version?.integerValue || '1') || 1;

    if (chunkCount <= 1) {
      if (typeof window !== 'undefined') {
        clientSongsCache = chunk0Songs;
        saveTopSongsSnapshot(chunk0Songs);
        writeSongsToIndexedDB(chunk0Songs, version);
      }
      return chunk0Songs;
    }

    // Wave 1: Fetch all remaining chunks in parallel (~15 reads)
    const remainingIndices = Array.from({ length: chunkCount - 1 }, (_, i) => i + 1);
    const remainingDocs = await Promise.all(
      remainingIndices.map((idx) => fetchFirestoreDoc(`song_chunks/${chunkDocId(idx)}`))
    );

    const allSongs = [...chunk0Songs, ...remainingDocs.flatMap(parseFirestoreChunkDocument)];

    if (typeof window !== 'undefined' && allSongs.length > 0) {
      clientSongsCache = allSongs;
      saveTopSongsSnapshot(allSongs);
      writeSongsToIndexedDB(allSongs, version);
    }

    return allSongs;
  };

  if (typeof window !== 'undefined') {
    clientFetchPromise = doFetch().finally(() => {
      clientFetchPromise = null;
    });
    return clientFetchPromise;
  }

  return doFetch();
}
