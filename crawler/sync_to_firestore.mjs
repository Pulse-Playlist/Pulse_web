#!/usr/bin/env node
/**
 * Zero-dependency Firestore uploader for PULSE (Node 20+ built-in crypto & fetch).
 * Packs 22,000+ songs from `songs.json` into ~16 popularity-sorted `song_chunks/chunk_NNN`
 * documents (~650 KB each) + `song_chunks/meta`, and optionally seeds `community_playlists`.
 *
 * Usage:
 *   node crawler/sync_to_firestore.mjs --dry-run
 *   node crawler/sync_to_firestore.mjs --service-account /path/to/pulse-service-account.json
 *   node crawler/sync_to_firestore.mjs --service-account key.json --songs /path/to/songs.json --seed-playlists
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_CHUNK_BYTES = 650_000; // safely under Firestore's 1 MiB doc limit
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

function parseArgs(argv) {
  const args = {
    serviceAccount: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
    songsPath: '',
    playlistsPath: '',
    seedPlaylists: false,
    dryRun: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--service-account' && argv[i + 1]) args.serviceAccount = argv[++i];
    else if (a === '--songs' && argv[i + 1]) args.songsPath = argv[++i];
    else if (a === '--playlists' && argv[i + 1]) args.playlistsPath = argv[++i];
    else if (a === '--seed-playlists') args.seedPlaylists = true;
    else if (a === '--dry-run') args.dryRun = true;
  }
  return args;
}

function findFile(explicitPath, candidates) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) throw new Error(`File not found: ${explicitPath}`);
    return explicitPath;
  }
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return '';
}

function packCompactSong(song) {
  const out = {
    t: song.title,
    a: song.artist,
    k: song.normalized_key || `${song.title}::${song.artist}`,
    g: song.genre_tag || 'pop',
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

function buildChunks(songs) {
  // Sort by popularity descending so chunk_000 delivers top hits on first paint
  const sorted = [...songs].sort(
    (a, b) =>
      (b.popularity_score ?? b.running_score ?? 0) -
      (a.popularity_score ?? a.running_score ?? 0)
  );

  const chunks = [];
  let current = [];
  let currentBytes = 2; // "[]"

  for (const song of sorted) {
    const packed = packCompactSong(song);
    const serialized = JSON.stringify(packed);
    const itemBytes = Buffer.byteLength(serialized, 'utf-8') + (current.length > 0 ? 1 : 0);

    if (current.length > 0 && currentBytes + itemBytes > MAX_CHUNK_BYTES) {
      chunks.push({
        index: chunks.length,
        count: current.length,
        payload: JSON.stringify(current),
      });
      current = [packed];
      currentBytes = 2 + Buffer.byteLength(serialized, 'utf-8');
    } else {
      current.push(packed);
      currentBytes += itemBytes;
    }
  }

  if (current.length > 0) {
    chunks.push({
      index: chunks.length,
      count: current.length,
      payload: JSON.stringify(current),
    });
  }

  return chunks;
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function mintAccessToken(creds) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: creds.client_email,
      scope: FIRESTORE_SCOPE,
      aud: TOKEN_ENDPOINT,
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${base64Url(signer.sign(creds.private_key))}`;

  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) {
    throw new Error(`OAuth2 token exchange failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function putFirestoreDoc(projectId, token, docPath, fields) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    throw new Error(`PATCH ${docPath} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
}

async function main() {
  const args = parseArgs(process.argv);

  const songsFile = findFile(args.songsPath, [
    path.resolve(__dirname, 'data/songs.json'),
    path.resolve(__dirname, '../web/public/data/songs.json'),
    '/Users/appledeveloperacademy/Documents/GitHub/Pulse_web/crawler/data/songs.json',
  ]);
  if (!songsFile) {
    throw new Error('Could not locate songs.json. Pass --songs /path/to/songs.json');
  }

  console.log(`[1/3] Reading ${songsFile}...`);
  const songs = JSON.parse(fs.readFileSync(songsFile, 'utf-8'));
  const chunks = buildChunks(songs);
  const totalBytes = chunks.reduce((sum, c) => sum + Buffer.byteLength(c.payload, 'utf-8'), 0);

  console.log(
    `[2/3] Packed ${songs.length.toLocaleString()} songs into ${chunks.length} Firestore chunks ` +
      `(${(totalBytes / 1024 / 1024).toFixed(2)} MB total, max ${(
        Math.max(...chunks.map((c) => Buffer.byteLength(c.payload, 'utf-8'))) / 1024
      ).toFixed(1)} KB/doc).`
  );

  if (args.dryRun) {
    console.log('[DRY RUN] Chunk breakdown:');
    for (const c of chunks) {
      console.log(
        `  song_chunks/chunk_${String(c.index).padStart(3, '0')}: ${c.count} songs (${(
          Buffer.byteLength(c.payload, 'utf-8') / 1024
        ).toFixed(1)} KB)`
      );
    }
    return;
  }

  if (!args.serviceAccount || !fs.existsSync(args.serviceAccount)) {
    throw new Error(
      'Service Account JSON required. Pass --service-account /path/to/serviceAccount.json (or set GOOGLE_APPLICATION_CREDENTIALS).'
    );
  }

  const creds = JSON.parse(fs.readFileSync(args.serviceAccount, 'utf-8'));
  const projectId = creds.project_id || 'pulse-763f9';
  console.log(`[3/3] Authenticating to Firebase project "${projectId}"...`);
  const token = await mintAccessToken(creds);
  const nowIso = new Date().toISOString();

  for (const c of chunks) {
    const docId = `chunk_${String(c.index).padStart(3, '0')}`;
    await putFirestoreDoc(projectId, token, `song_chunks/${docId}`, {
      index: { integerValue: String(c.index) },
      count: { integerValue: String(c.count) },
      payload: { stringValue: c.payload },
      updatedAt: { stringValue: nowIso },
    });
    console.log(`  Uploaded song_chunks/${docId} (${c.count} songs)`);
  }

  await putFirestoreDoc(projectId, token, 'song_chunks/meta', {
    totalSongs: { integerValue: String(songs.length) },
    chunkCount: { integerValue: String(chunks.length) },
    version: { integerValue: String(Math.floor(Date.now() / 1000)) },
    updatedAt: { stringValue: nowIso },
  });
  console.log(`  Uploaded song_chunks/meta (total=${songs.length}, chunks=${chunks.length})`);

  if (args.seedPlaylists) {
    const playlistsFile = findFile(args.playlistsPath, [
      path.resolve(__dirname, '../web/public/data/playlists.json'),
      '/Users/appledeveloperacademy/Documents/GitHub/Pulse_web/web/public/data/playlists.json',
    ]);
    if (playlistsFile) {
      const playlists = JSON.parse(fs.readFileSync(playlistsFile, 'utf-8'));
      for (const pl of playlists) {
        const packedSongs = (pl.songs || []).map(packCompactSong);
        await putFirestoreDoc(projectId, token, `community_playlists/${pl.id}`, {
          id: { stringValue: String(pl.id) },
          name: { stringValue: String(pl.name) },
          author: { stringValue: String(pl.author || 'PULSE 러너') },
          bpm: { integerValue: String(Math.round(pl.bpm || 150)) },
          categories: {
            arrayValue: {
              values: (pl.categories || ['band']).map((c) => ({ stringValue: String(c) })),
            },
          },
          songsJson: { stringValue: JSON.stringify(packedSongs) },
          likes: { integerValue: String(Math.max(0, Math.round(pl.likes || 0))) },
          createdAt: { stringValue: String(pl.createdAt || nowIso) },
        });
        console.log(`  Seeded community_playlists/${pl.id} (${pl.name})`);
      }
    }
  }

  console.log('Done! Firestore is now live with the full PULSE catalog.');
}

main().catch((err) => {
  console.error('[ERROR]', err.message);
  process.exit(1);
});
