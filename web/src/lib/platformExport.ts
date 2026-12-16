import { type Song, type GenreTag, type AppLanguage, getSongTitle, getSongArtist } from '@/types/song';
import { getSongBpm } from './playlistGenerator';

export type PlatformKey = 'youtube_music' | 'spotify' | 'apple_music' | 'melon' | 'bugs';

/**
 * Direct platform song link resolvers
 */

export function getAppleMusicUrl(song: Song): string {
  if (song.itunes_track_id && /^\d+$/.test(String(song.itunes_track_id))) {
    return `https://music.apple.com/kr/song/${encodeURIComponent(String(song.itunes_track_id))}`;
  }
  return `https://music.apple.com/kr/search?term=${encodeURIComponent(song.artist + ' ' + song.title)}`;
}

export function getYouTubeMusicUrl(song: Song): string {
  return `https://music.youtube.com/search?q=${encodeURIComponent(song.artist + ' ' + song.title)}`;
}

export function getSpotifyUrl(song: Song): string {
  return `https://open.spotify.com/search/${encodeURIComponent(song.artist + ' ' + song.title)}`;
}

export function getMelonUrl(song: Song): string {
  if (song.melon_song_id && /^\d+$/.test(String(song.melon_song_id))) {
    return `https://www.melon.com/song/detail.htm?songId=${encodeURIComponent(String(song.melon_song_id))}`;
  }
  return `https://www.melon.com/search/total/index.htm?q=${encodeURIComponent(song.artist + ' ' + song.title)}`;
}

export function getBugsUrl(song: Song): string {
  if (song.bugs_track_id && /^\d+$/.test(String(song.bugs_track_id))) {
    return `https://music.bugs.co.kr/track/${encodeURIComponent(String(song.bugs_track_id))}`;
  }
  return `https://music.bugs.co.kr/search/integrated?q=${encodeURIComponent(song.artist + ' ' + song.title)}`;
}

export interface PlatformMetadata {
  key: PlatformKey;
  name: string;
  koreanName: string;
  badge: string;
  badgeColor: string;
  accentColor: string;
  homeUrl: string;
  description: string;
  getTrackUrl: (song: Song) => string;
}

export const PLATFORMS: Record<PlatformKey, PlatformMetadata> = {
  apple_music: {
    key: 'apple_music',
    name: 'Apple Music',
    koreanName: '애플 뮤직',
    badge: '원클릭 공식 연동',
    badgeColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    accentColor: '#FA243C',
    homeUrl: 'https://music.apple.com/kr',
    description: 'MusicKit JS로 내 보관함에 즉시 플레이리스트 생성',
    getTrackUrl: getAppleMusicUrl,
  },
  youtube_music: {
    key: 'youtube_music',
    name: 'YouTube Music',
    koreanName: '유튜브 뮤직',
    badge: '인기 1위',
    badgeColor: 'bg-red-500/10 text-red-500 border-red-500/30',
    accentColor: '#FF0000',
    homeUrl: 'https://music.youtube.com',
    description: 'YouTube Music 검색 및 웹 바로가기',
    getTrackUrl: getYouTubeMusicUrl,
  },
  spotify: {
    key: 'spotify',
    name: 'Spotify',
    koreanName: '스포티파이',
    badge: '글로벌 1위',
    badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    accentColor: '#1DB954',
    homeUrl: 'https://open.spotify.com',
    description: 'Spotify 검색 및 웹 바로가기',
    getTrackUrl: getSpotifyUrl,
  },
  melon: {
    key: 'melon',
    name: 'Melon',
    koreanName: '멜론',
    badge: '국내 1위',
    badgeColor: 'bg-lime-500/10 text-lime-500 border-lime-500/30',
    accentColor: '#00CD3C',
    homeUrl: 'https://www.melon.com',
    description: '멜론 검색 및 곡 ID 연동 바로가기',
    getTrackUrl: getMelonUrl,
  },
  bugs: {
    key: 'bugs',
    name: 'Bugs',
    koreanName: '벅스',
    badge: '고음질 FLAC',
    badgeColor: 'bg-orange-500/10 text-orange-500 border-orange-500/30',
    accentColor: '#FF3B30',
    homeUrl: 'https://music.bugs.co.kr',
    description: '벅스 검색 및 트랙 ID 연동 바로가기',
    getTrackUrl: getBugsUrl,
  },
};

/**
 * Clean `Artist - Title` lines (standard format accepted by TuneMyMusic, Soundiiz, Spotlistr, and Melon/Spotify text importers).
 */
export function formatTracklistForImport(playlist: Song[], lang: AppLanguage = 'ko'): string {
  return playlist.map((song) => `${getSongArtist(song, lang)} - ${getSongTitle(song, lang)}`).join('\n');
}

/**
 * Escapes a CSV column value.
 */
export function escapeCsv(val: string | number | null | undefined): string {
  let s = String(val ?? '');
  // Neutralize Excel/Sheets CSV formula injection
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Downloads `PULSE_${targetBpm}BPM_Playlist.csv` with columns:
 * Title,Artist,Album,BPM,Genre,AppleMusicURL,YouTubeMusicURL
 * Includes UTF-8 BOM so Excel opens it with perfect Korean encoding.
 */
export function downloadPlaylistCsv(
  playlist: Song[],
  targetBpm: number,
  customPlaylistName?: string,
  lang: AppLanguage = 'ko'
): void {
  const headers = ['Title', 'Artist', 'Album', 'BPM', 'Genre', 'AppleMusicURL', 'YouTubeMusicURL'];
  const rows = playlist.map((song) => [
    escapeCsv(getSongTitle(song, lang)),
    escapeCsv(getSongArtist(song, lang)),
    escapeCsv(song.album || ''),
    escapeCsv(getSongBpm(song)),
    escapeCsv(song.genre_tag),
    escapeCsv(getAppleMusicUrl(song)),
    escapeCsv(getYouTubeMusicUrl(song)),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const sanitized = customPlaylistName ? customPlaylistName.replace(/[^\w\s\uac00-\ud7a3-]/gi, '_').trim() : '';
  const filename = sanitized ? `${sanitized}.csv` : `PULSE_${targetBpm}BPM_Playlist.csv`;
  triggerBrowserDownload(blob, filename);
}

/**
 * Downloads `.m3u8` playlist file.
 */
export function downloadPlaylistM3u(
  playlist: Song[],
  targetBpm: number,
  customPlaylistName?: string,
  lang: AppLanguage = 'ko'
): void {
  const plName = (customPlaylistName || `PULSE ${targetBpm} BPM Running Playlist`).replace(/[\r\n]+/g, ' ').trim();
  const header = `#EXTM3U\n#PLAYLIST:${plName}\n`;
  const tracks = playlist
    .map((song) => {
      const dur = song.duration_sec || 210;
      const title = `${getSongArtist(song, lang)} - ${getSongTitle(song, lang)}`.replace(/[\r\n]+/g, ' ');
      const url =
        song.preview_url && song.preview_url.startsWith('https://')
          ? song.preview_url.replace(/[\r\n]+/g, '')
          : getYouTubeMusicUrl(song);
      return `#EXTINF:${dur},${title}\n${url}`;
    })
    .join('\n');

  const content = header + tracks;
  const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8;' });
  const sanitized = customPlaylistName ? customPlaylistName.replace(/[^\w\s\uac00-\ud7a3-]/gi, '_').trim() : '';
  const filename = sanitized ? `${sanitized}.m3u8` : `PULSE_${targetBpm}BPM_Playlist.m3u8`;
  triggerBrowserDownload(blob, filename);
}

/**
 * Generates a shareable URL with query params `?bpm=${targetBpm}&cats=${categories.join(',')}`
 * so sharing the link opens that exact playlist config!
 */
export function getShareableUrl(targetBpm: number, categories: GenreTag[]): string {
  const cats = categories.join(',');
  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.origin}/playlist?bpm=${targetBpm}&cats=${encodeURIComponent(cats)}`;
  }
  return `https://pulserun.app/playlist?bpm=${targetBpm}&cats=${encodeURIComponent(cats)}`;
}

/**
 * Helper to trigger file download in browser
 */
function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
