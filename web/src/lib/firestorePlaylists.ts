import type { GenreTag, SavedPlaylist, Song } from '@/types/song';
import { getFirebaseConfig, getFirestoreRestBase } from './firebase';
import { getFirestoreAdminToken } from './firebaseServer';
import { type CompactSong, packCompactSong, unpackCompactSong } from './firestoreSongs';

const COLLECTION = 'community_playlists';
const VALID_GENRES = new Set<GenreTag>(['band', 'kpop', 'rock', 'hiphop', 'edm', 'pop', 'jpop']);

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
}

interface FirestorePlaylistDoc {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function toFirestorePlaylistFields(pl: SavedPlaylist): Record<string, FirestoreValue> {
  const packedSongs = pl.songs.map(packCompactSong);
  return {
    id: { stringValue: pl.id },
    name: { stringValue: pl.name },
    author: { stringValue: pl.author },
    bpm: { integerValue: String(Math.round(pl.bpm)) },
    categories: {
      arrayValue: {
        values: pl.categories.map((c) => ({ stringValue: c })),
      },
    },
    songsJson: { stringValue: JSON.stringify(packedSongs) },
    likes: { integerValue: String(Math.max(0, Math.round(pl.likes || 0))) },
    createdAt: { stringValue: pl.createdAt },
  };
}

function fromFirestorePlaylistDoc(doc: FirestorePlaylistDoc): SavedPlaylist | null {
  const f = doc.fields;
  if (!f) return null;

  const docId = doc.name?.split('/').pop();
  const id = f.id?.stringValue || docId;
  const name = f.name?.stringValue;
  if (!id || !name) return null;

  const bpm = Number(f.bpm?.integerValue || '150') || 150;
  const likes = Number(f.likes?.integerValue || '0') || 0;
  const author = f.author?.stringValue || 'PULSE 러너';
  const createdAt = f.createdAt?.stringValue || new Date().toISOString();
  const categories = (f.categories?.arrayValue?.values || [])
    .map((v) => v.stringValue as GenreTag)
    .filter((c) => VALID_GENRES.has(c));

  let songs: Song[] = [];
  if (f.songsJson?.stringValue) {
    try {
      const parsed = JSON.parse(f.songsJson.stringValue);
      if (Array.isArray(parsed)) {
        songs = (parsed as CompactSong[]).map(unpackCompactSong);
      }
    } catch {
      songs = [];
    }
  }

  return {
    id,
    name,
    author,
    bpm,
    categories: categories.length > 0 ? categories : ['band'],
    songs,
    likes,
    createdAt,
  };
}

/**
 * Lists community playlists from Firestore via public REST read (sorted newest-first).
 * Returns null if Firestore is unavailable/unconfigured so callers can fall back cleanly.
 */
export async function listFirestorePlaylists(pageSize = 100): Promise<SavedPlaylist[] | null> {
  const config = getFirebaseConfig();
  if (!config.projectId || !config.apiKey) return null;

  const base = getFirestoreRestBase(config);
  const url = `${base}/${COLLECTION}?pageSize=${pageSize}&key=${encodeURIComponent(config.apiKey)}`;

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { documents?: FirestorePlaylistDoc[] };
    const docs = Array.isArray(data.documents) ? data.documents : [];
    const parsed = docs
      .map(fromFirestorePlaylistDoc)
      .filter((p): p is SavedPlaylist => p !== null);

    parsed.sort((a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0));
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Persists a single validated playlist document to Firestore using the server Service Account.
 * Returns true if written to Firestore, false if admin credentials are not configured.
 */
export async function saveFirestorePlaylist(playlist: SavedPlaylist): Promise<boolean> {
  const token = await getFirestoreAdminToken();
  if (!token) return false;

  const base = getFirestoreRestBase();
  const url = `${base}/${COLLECTION}/${encodeURIComponent(playlist.id)}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: toFirestorePlaylistFields(playlist) }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore save playlist failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  return true;
}

/**
 * Atomically increments a playlist's `likes` counter in Firestore via fieldTransform.
 * Returns the updated like count, or null if admin credentials are not configured.
 */
export async function incrementFirestorePlaylistLikes(id: string): Promise<number | null> {
  const token = await getFirestoreAdminToken();
  if (!token) return null;

  const config = getFirebaseConfig();
  const docName = `projects/${config.projectId}/databases/(default)/documents/${COLLECTION}/${id}`;
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/(default)/documents:commit`;

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          transform: {
            document: docName,
            fieldTransforms: [
              {
                fieldPath: 'likes',
                increment: { integerValue: '1' },
              },
            ],
          },
          currentDocument: { exists: true },
        },
      ],
    }),
    cache: 'no-store',
  });

  if (res.status === 404 || res.status === 400) {
    return -1; // document not found
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore increment likes failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    writeResults?: Array<{ transformResults?: Array<{ integerValue?: string }> }>;
  };
  const nextVal = Number(data.writeResults?.[0]?.transformResults?.[0]?.integerValue || '1');
  return Number.isFinite(nextVal) ? nextVal : 1;
}
