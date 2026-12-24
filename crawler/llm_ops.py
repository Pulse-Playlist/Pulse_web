#!/usr/bin/env python3
"""
PULSE Local LLM Operations CLI (Ollama MLX / OpenAI-compatible).

Uses the local Apple Silicon MLX runner (default: Ollama `gemma4:26b` on localhost:11434)
for zero-cost offline batch operations:
  1. audit-tracks     : Batch-audit songs for running suitability, genre accuracy, BPM octave traps, and mood tags.
  2. expand-clusters  : Generate related-artist clusters and KO/EN aliases for top uncurated DB artists.
  3. curate-playlist  : Curate a themed running playlist with title/copy from BPM-matched DB candidates.

All outputs are written to `crawler/data/` with JSONL checkpointing; nothing mutates production DB/code directly.
"""

import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import sys
import time
from typing import Any, Dict, List, Optional, Set, Tuple
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
DATA_DIR = BASE_DIR / "data"
SONGS_JSON_PATH = DATA_DIR / "songs.json"
ARTIST_CLUSTERS_TS_PATH = PROJECT_ROOT / "web" / "src" / "lib" / "artistClusters.ts"
SEED_ARTIST_META_TS_PATH = PROJECT_ROOT / "web" / "src" / "lib" / "seedArtistMetadata.ts"

def load_local_env() -> None:
    """Loads key=value pairs from crawler/.env and web/.env.local without extra deps."""
    for env_path in (BASE_DIR / ".env", PROJECT_ROOT / "web" / ".env.local"):
        if not env_path.exists():
            continue
        for raw in env_path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


load_local_env()

DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
DEFAULT_MODEL = os.getenv("PULSE_LLM_MODEL", "gemma4:26b")
DEFAULT_FIREBASE_PROJECT_ID = os.getenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "pulse-763f9")
DEFAULT_FIREBASE_API_KEY = os.getenv(
    "NEXT_PUBLIC_FIREBASE_API_KEY", "AIzaSyDDq2C53a2bZ5Que_gBh4BEWvwv1J0zX60"
)

VALID_GENRES = ["band", "kpop", "rock", "hiphop", "edm", "pop", "jpop"]
MOOD_TAGS = ["warmup", "steady_run", "night_run", "interval", "sprint", "rainy", "recovery"]


def http_json(
    url: str,
    payload: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    timeout: int = 180,
) -> Any:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_headers = {"Accept": "application/json"}
    if payload is not None:
        req_headers["Content-Type"] = "application/json"
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=data, headers=req_headers, method="POST" if data else "GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Request failed ({url}): {exc}") from exc


def call_ollama_json(
    system_prompt: str,
    user_prompt: str,
    schema: Dict[str, Any],
    model: str = DEFAULT_MODEL,
    base_url: str = DEFAULT_OLLAMA_URL,
    num_ctx: int = 4096,
) -> Tuple[Any, Dict[str, float]]:
    """Calls Ollama /api/chat with MLX-friendly settings: think=False, temperature=0, JSON Schema format."""
    endpoint = f"{base_url.rstrip('/')}/api/chat"
    payload = {
        "model": model,
        "stream": False,
        "think": False,
        "format": schema,
        "keep_alive": "15m",
        "options": {
            "temperature": 0,
            "num_ctx": num_ctx,
        },
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    t0 = time.perf_counter()
    res = http_json(endpoint, payload=payload, timeout=300)
    wall_s = time.perf_counter() - t0
    content = res.get("message", {}).get("content", "")
    eval_cnt = res.get("eval_count", 0)
    eval_s = max(res.get("eval_duration", 1) / 1e9, 1e-6)
    prompt_cnt = res.get("prompt_eval_count", 0)
    prompt_s = max(res.get("prompt_eval_duration", 1) / 1e9, 1e-6)
    stats = {
        "wall_s": wall_s,
        "prompt_tok": prompt_cnt,
        "prompt_tps": prompt_cnt / prompt_s,
        "eval_tok": eval_cnt,
        "eval_tps": eval_cnt / eval_s,
    }
    return json.loads(content), stats


def unpack_song(row: Dict[str, Any]) -> Dict[str, Any]:
    meta: Dict[str, Any] = {}
    src = row.get("source")
    if isinstance(src, str) and src.startswith("{"):
        try:
            meta = json.loads(src)
        except json.JSONDecodeError:
            pass
    return {
        "normalized_key": row.get("normalized_key") or f"{row.get('title', '')}::{row.get('artist', '')}",
        "title": row.get("title") or "",
        "artist": row.get("artist") or "",
        "title_ko": meta.get("t_ko") or row.get("title_ko") or row.get("title") or "",
        "artist_ko": meta.get("a_ko") or row.get("artist_ko") or row.get("artist") or "",
        "genre_tag": meta.get("g") or row.get("genre_tag") or "pop",
        "raw_bpm": round(float(row.get("raw_bpm") or row.get("running_bpm") or 0), 1),
        "running_bpm": int(round(float(row.get("running_bpm") or row.get("raw_bpm") or 0))),
        "running_score": round(float(row.get("running_score") or 0), 1),
        "popularity_score": meta.get("pop") or row.get("popularity_score") or row.get("running_score") or 0,
        "duration_sec": int(row.get("duration_sec") or 0),
        "album": row.get("album") or "",
    }


def unpack_compact_firestore_song(raw: Dict[str, Any]) -> Dict[str, Any]:
    title = raw.get("t", "")
    artist = raw.get("a", "")
    raw_bpm = raw.get("rb") or 0
    return {
        "title": title,
        "artist": artist,
        "title_ko": raw.get("tk") or title,
        "title_en": raw.get("te") or title,
        "artist_ko": raw.get("ak") or artist,
        "artist_en": raw.get("ae") or artist,
        "normalized_key": raw.get("k") or f"{title}::{artist}",
        "album": raw.get("al"),
        "duration_sec": raw.get("d") or 0,
        "genre_tag": raw.get("g") or "pop",
        "raw_bpm": raw_bpm,
        "running_bpm": raw.get("mb") or raw_bpm,
        "running_score": raw.get("rs") or 75,
        "popularity_score": raw.get("p") or raw.get("rs") or 75,
        "artist_track_rank": raw.get("rk"),
    }


def load_songs(
    limit: Optional[int] = None,
    order: str = "running_score.desc.nullslast",
    songs_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    """Loads songs from a local JSON file if present, else fetches chunked catalog from Firestore REST API."""
    del order  # Firestore song_chunks are pre-sorted by popularity descending
    path = songs_path or SONGS_JSON_PATH
    if path.exists():
        with open(path, "r", encoding="utf-8") as f:
            raw = json.load(f)
        songs = [unpack_song(r) for r in raw if isinstance(r, dict)]
        return songs[:limit] if limit else songs

    base = (
        f"https://firestore.googleapis.com/v1/projects/{DEFAULT_FIREBASE_PROJECT_ID}"
        "/databases/(default)/documents/song_chunks"
    )
    meta = http_json(f"{base}/meta?key={DEFAULT_FIREBASE_API_KEY}", timeout=20)
    chunk_count = int(meta.get("fields", {}).get("chunkCount", {}).get("integerValue", "1"))

    songs: List[Dict[str, Any]] = []
    for idx in range(chunk_count):
        if limit is not None and len(songs) >= limit:
            break
        doc = http_json(
            f"{base}/chunk_{idx:03d}?key={DEFAULT_FIREBASE_API_KEY}",
            timeout=30,
        )
        payload = doc.get("fields", {}).get("payload", {}).get("stringValue", "[]")
        rows = json.loads(payload)
        songs.extend(unpack_compact_firestore_song(r) for r in rows)

    return songs[:limit] if limit else songs


def load_done_keys(jsonl_path: Path) -> Set[str]:
    done: Set[str] = set()
    if not jsonl_path.exists():
        return done
    with open(jsonl_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                done.add(json.loads(line)["normalized_key"])
            except Exception:
                pass
    return done


def cmd_audit_tracks(args: argparse.Namespace) -> None:
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    done_keys = set() if args.fresh else load_done_keys(out_path)

    songs_path = Path(args.songs) if args.songs else None
    songs = load_songs(limit=args.limit, songs_path=songs_path)
    pending = [s for s in songs if s["normalized_key"] not in done_keys]
    print(f"[audit-tracks] loaded={len(songs)}, already_done={len(done_keys)}, pending={len(pending)}")
    if not pending:
        print("[audit-tracks] Nothing to process.")
        return

    schema = {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "running_fit": {"type": "boolean"},
                        "suggested_genre": {"type": "string", "enum": VALID_GENRES},
                        "bpm_suspect": {"type": "string", "enum": ["ok", "probably_half", "probably_double"]},
                        "mood_tags": {
                            "type": "array",
                            "items": {"type": "string", "enum": MOOD_TAGS},
                        },
                        "reason": {"type": "string"},
                    },
                    "required": ["id", "running_fit", "suggested_genre", "bpm_suspect", "mood_tags", "reason"],
                },
            }
        },
        "required": ["items"],
    }

    system_prompt = (
        "You audit songs for PULSE, a Korean running-cadence playlist app.\n"
        "For each numbered track, evaluate:\n"
        "- running_fit: false for skits, intros/outros (<75s), narrations, slow acoustic/ballad tracks, carols, or lullabies; true for rhythmic songs runners enjoy.\n"
        "- suggested_genre: best fit among [band, kpop, rock, hiphop, edm, pop, jpop].\n"
        "- bpm_suspect: 'probably_half' if raw_bpm looks doubled (e.g. slow 80 BPM ballad tagged 160), 'probably_double' if raw_bpm looks halved (e.g. fast 170 BPM rock tagged 85), else 'ok'.\n"
        "- mood_tags: 1-2 tags from [warmup, steady_run, night_run, interval, sprint, rainy, recovery].\n"
        "- reason: empty string '' if clean, or a brief <=10-word Korean note when flagged/changed.\n"
        "Return every input id in order."
    )

    mode = "w" if args.fresh else "a"
    flagged_count = 0
    total_written = 0

    with open(out_path, mode, encoding="utf-8") as out_f:
        for start in range(0, len(pending), args.batch_size):
            batch = pending[start : start + args.batch_size]
            lines = [
                f"{idx}: {s['artist']} - {s['title']} | genre={s['genre_tag']} | bpm={s['raw_bpm']} | dur={s['duration_sec']}s"
                for idx, s in enumerate(batch)
            ]
            result, stats = call_ollama_json(
                system_prompt=system_prompt,
                user_prompt="\n".join(lines),
                schema=schema,
                model=args.model,
                base_url=args.base_url,
                num_ctx=4096,
            )
            by_id = {item["id"]: item for item in result.get("items", [])}
            for idx, song in enumerate(batch):
                ev = by_id.get(idx)
                if not ev:
                    continue
                record = {
                    "normalized_key": song["normalized_key"],
                    "artist": song["artist"],
                    "title": song["title"],
                    "genre_tag": song["genre_tag"],
                    "raw_bpm": song["raw_bpm"],
                    **{k: ev[k] for k in ("running_fit", "suggested_genre", "bpm_suspect", "mood_tags", "reason")},
                }
                out_f.write(json.dumps(record, ensure_ascii=False) + "\n")
                total_written += 1
                if (
                    not record["running_fit"]
                    or record["bpm_suspect"] != "ok"
                    or record["suggested_genre"] != song["genre_tag"]
                ):
                    flagged_count += 1
            out_f.flush()
            print(
                f"  batch {start // args.batch_size + 1}: {len(batch)} tracks in {stats['wall_s']:.2f}s "
                f"(prefill {stats['prompt_tps']:.1f} tok/s, decode {stats['eval_tps']:.1f} tok/s)"
            )

    print(f"[audit-tracks] Done. wrote={total_written}, flagged={flagged_count} -> {out_path}")


def extract_curated_artists() -> Set[str]:
    if not ARTIST_CLUSTERS_TS_PATH.exists():
        return set()
    text = ARTIST_CLUSTERS_TS_PATH.read_text(encoding="utf-8")
    m = re.search(r"export const ARTIST_SIMILARITY_CLUSTERS[^=]*=\s*\{([\s\S]*?)\n\};", text)
    if not m:
        return set()
    return set(re.findall(r"^\s*['\"]([^'\"]+)['\"]\s*:", m.group(1), flags=re.MULTILINE))


def load_seed_artist_metadata() -> Dict[str, Dict[str, Any]]:
    if not SEED_ARTIST_META_TS_PATH.exists():
        return {}
    text = SEED_ARTIST_META_TS_PATH.read_text(encoding="utf-8")
    m = re.search(r"SEED_ARTIST_METADATA[^=]*=\s*(\{[\s\S]*\});", text)
    if not m:
        return {}
    return json.loads(m.group(1))


def cmd_expand_clusters(args: argparse.Namespace) -> None:
    curated = extract_curated_artists()
    seed_meta = load_seed_artist_metadata()

    # Use local seedArtistMetadata.ts (522 real PULSE DB artists) if --from-seed or no local songs.json
    if args.from_seed or (not args.songs and not SONGS_JSON_PATH.exists() and seed_meta):
        by_genre: Dict[str, List[Dict[str, Any]]] = {g: [] for g in VALID_GENRES}
        for artist_name, meta in seed_meta.items():
            g = meta.get("genre")
            if g in by_genre:
                by_genre[g].append(meta)
        valid_pool = set(seed_meta.keys())
        print(f"[expand-clusters] source=seedArtistMetadata.ts, total={len(seed_meta)}, curated={len(curated)}")
    else:
        songs_path = Path(args.songs) if args.songs else None
        songs = load_songs(limit=args.scan_limit, songs_path=songs_path)
        counts: Counter[str] = Counter()
        artist_genre: Dict[str, Counter[str]] = {}
        for s in songs:
            a = s["artist"].strip()
            if not a:
                continue
            counts[a] += 1
            artist_genre.setdefault(a, Counter())[s["genre_tag"]] += 1
        by_genre = {g: [] for g in VALID_GENRES}
        for a, cnt in counts.items():
            g = artist_genre[a].most_common(1)[0][0]
            if g in by_genre:
                by_genre[g].append({"name": a, "nameKo": a, "nameEn": a, "genre": g, "trackCount": cnt, "bpm130_180Count": cnt})
        valid_pool = set(counts.keys())
        print(f"[expand-clusters] source=songs, total={len(counts)}, curated={len(curated)}")

    schema = {
        "type": "object",
        "properties": {
            "clusters": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "artist": {"type": "string"},
                        "related": {"type": "array", "items": {"type": "string"}},
                        "aliases": {"type": "array", "items": {"type": "string"}},
                    },
                    "required": ["artist", "related", "aliases"],
                },
            }
        },
        "required": ["clusters"],
    }

    system_prompt = (
        "You expand PULSE's running music artist similarity graph.\n"
        "For each target artist, return:\n"
        "- related: 6 to 8 stylistically similar artists chosen STRICTLY from the provided Allowed Pool (exact spelling, never include the target artist itself).\n"
        "- aliases: 0 to 2 common Korean/English search aliases (only if different from the artist name).\n"
        "Return every target artist."
    )

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    all_clusters: Dict[str, Dict[str, Any]] = {}
    if out_path.exists() and not args.fresh:
        try:
            all_clusters = json.loads(out_path.read_text(encoding="utf-8"))
        except Exception:
            all_clusters = {}

    per_genre = max(1, args.per_genre)

    for genre in VALID_GENRES:
        genre_artists = sorted(
            by_genre[genre],
            key=lambda m: (m.get("bpm130_180Count", 0), m.get("trackCount", 0)),
            reverse=True,
        )
        pool_names = [m["name"] for m in genre_artists]
        targets = [
            m for m in genre_artists
            if m["name"] not in curated and m["name"] not in all_clusters
        ][:per_genre]
        if not targets:
            continue

        pool_str = ", ".join(pool_names)
        for start in range(0, len(targets), args.batch_size):
            batch = targets[start : start + args.batch_size]
            target_lines = [
                f"- {m['name']} (ko={m.get('nameKo', m['name'])}, en={m.get('nameEn', m['name'])})"
                for m in batch
            ]
            user_prompt = (
                f"Genre: {genre}\n"
                f"Allowed Pool (use EXACT names only):\n{pool_str}\n\n"
                f"Target artists:\n" + "\n".join(target_lines)
            )
            result, stats = call_ollama_json(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                schema=schema,
                model=args.model,
                base_url=args.base_url,
                num_ctx=4096,
            )
            for item in result.get("clusters", []):
                artist_key = item["artist"]
                if artist_key not in valid_pool:
                    continue
                cleaned_related: List[str] = []
                for rel in item.get("related", []):
                    if rel in valid_pool and rel != artist_key and rel not in cleaned_related:
                        cleaned_related.append(rel)
                if len(cleaned_related) >= 3:
                    all_clusters[artist_key] = {
                        "genre": genre,
                        "related": cleaned_related[:8],
                        "aliases": [a.strip() for a in item.get("aliases", []) if a.strip() and a.strip() != artist_key][:3],
                    }
            out_path.write_text(json.dumps(all_clusters, ensure_ascii=False, indent=2), encoding="utf-8")
            print(
                f"  [{genre}] batch {start // args.batch_size + 1}: {len(batch)} artists in {stats['wall_s']:.2f}s "
                f"(prefill {stats['prompt_tps']:.1f} tok/s, decode {stats['eval_tps']:.1f} tok/s)"
            )

    print(f"[expand-clusters] Saved {len(all_clusters)} artists -> {out_path}")


def cmd_curate_playlist(args: argparse.Namespace) -> None:
    genres = [g.strip().lower() for g in args.genres.split(",") if g.strip() in VALID_GENRES]
    if not genres:
        raise SystemExit(f"Invalid genres. Choose from: {', '.join(VALID_GENRES)}")

    songs_path = Path(args.songs) if args.songs else None
    songs = load_songs(limit=args.scan_limit, songs_path=songs_path)
    candidates = [
        s
        for s in songs
        if s["genre_tag"] in genres and abs(s["raw_bpm"] - args.bpm) <= 2
    ][:60]
    if len(candidates) < 5:
        raise SystemExit(f"Too few candidates ({len(candidates)}) for {args.bpm} BPM in {genres}")

    schema = {
        "type": "object",
        "properties": {
            "name_ko": {"type": "string"},
            "name_en": {"type": "string"},
            "description_ko": {"type": "string"},
            "selected_ids": {"type": "array", "items": {"type": "integer"}},
        },
        "required": ["name_ko", "name_en", "description_ko", "selected_ids"],
    }

    system_prompt = (
        "You are a running music curator for PULSE. Select cohesive tracks that build energy nicely for the requested theme, "
        "avoiding duplicate artists back-to-back, and write catchy Korean & English playlist titles."
    )
    lines = [
        f"{idx}: {s['artist']} - {s['title']} ({s['raw_bpm']} BPM, {s['genre_tag']})"
        for idx, s in enumerate(candidates)
    ]
    user_prompt = (
        f"Theme: {args.theme}\nTarget BPM: {args.bpm}\nSelect exactly {min(args.count, len(candidates))} track IDs:\n"
        + "\n".join(lines)
    )

    result, stats = call_ollama_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        schema=schema,
        model=args.model,
        base_url=args.base_url,
        num_ctx=4096,
    )
    seen_ids: Set[int] = set()
    picked = []
    for idx in result.get("selected_ids", []):
        if 0 <= idx < len(candidates) and idx not in seen_ids:
            seen_ids.add(idx)
            picked.append(candidates[idx])

    output = {
        "id": f"pl-ai-{int(time.time())}",
        "name": result["name_ko"],
        "name_en": result["name_en"],
        "description": result["description_ko"],
        "author": "PULSE 에디터",
        "bpm": args.bpm,
        "categories": genres,
        "songs": picked,
        "likes": 1,
    }
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"[curate-playlist] '{output['name']}' ({len(picked)} tracks) in {stats['wall_s']:.2f}s "
        f"(decode {stats['eval_tps']:.1f} tok/s) -> {out_path}"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="PULSE Local LLM Operations CLI (Ollama MLX)")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"Ollama model name (default: {DEFAULT_MODEL})")
    parser.add_argument("--base-url", default=DEFAULT_OLLAMA_URL, help=f"Ollama base URL (default: {DEFAULT_OLLAMA_URL})")
    parser.add_argument("--songs", default=None, help="Optional local songs JSON path (defaults to crawler/data/songs.json or Firestore)")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_audit = sub.add_parser("audit-tracks", help="Batch-audit songs for running fit, genre, BPM octave traps, moods")
    p_audit.add_argument("--limit", type=int, default=40, help="Max songs to load")
    p_audit.add_argument("--batch-size", type=int, default=20, help="Tracks per LLM request")
    p_audit.add_argument("--out", default=str(DATA_DIR / "llm_track_audit.jsonl"), help="Output JSONL path")
    p_audit.add_argument("--fresh", action="store_true", help="Ignore existing checkpoint and overwrite output")
    p_audit.set_defaults(func=cmd_audit_tracks)

    p_cluster = sub.add_parser("expand-clusters", help="Generate related artists & KO/EN aliases for top uncurated artists")
    p_cluster.add_argument("--scan-limit", type=int, default=5000, help="Songs to scan for artist ranking")
    p_cluster.add_argument("--per-genre", type=int, default=15, help="Uncurated artists to expand per genre")
    p_cluster.add_argument("--batch-size", type=int, default=15, help="Artists per LLM request")
    p_cluster.add_argument("--from-seed", action="store_true", help="Use web/src/lib/seedArtistMetadata.ts directly")
    p_cluster.add_argument("--fresh", action="store_true", help="Ignore existing output and regenerate")
    p_cluster.add_argument("--out", default=str(DATA_DIR / "llm_artist_clusters.json"), help="Output JSON path")
    p_cluster.set_defaults(func=cmd_expand_clusters)

    p_curate = sub.add_parser("curate-playlist", help="Curate a themed running playlist from BPM-matched songs")
    p_curate.add_argument("--bpm", type=int, default=160)
    p_curate.add_argument("--genres", default="band,rock", help="Comma-separated genre tags")
    p_curate.add_argument("--theme", default="한강 야간 질주 러닝")
    p_curate.add_argument("--count", type=int, default=20)
    p_curate.add_argument("--scan-limit", type=int, default=3000)
    p_curate.add_argument("--out", default=str(DATA_DIR / "llm_curated_playlist.json"))
    p_curate.set_defaults(func=cmd_curate_playlist)

    args = parser.parse_args()
    try:
        args.func(args)
    except (urllib.error.URLError, RuntimeError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
