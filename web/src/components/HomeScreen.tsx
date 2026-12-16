'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import {
  Play,
  Pause,
  ChevronRight,
  Heart,
  Music2,
  Sparkles,
  Activity,
  ArrowUpRight,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { playTapKick, playPopSound } from '@/lib/soundEffects';
import {
  AppLanguage,
  SavedPlaylist,
  Song,
  getSongTitle,
  getSongArtist,
  getSongKey,
  getSizedCoverUrl,
} from '@/types/song';
import { getPlaylistCoverUrl, getSongBpm } from '@/lib/playlistGenerator';

export interface HomeScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  lang: AppLanguage;
  onToggleLang: () => void;
  onStart: () => void;
  onOpenArtistSelect?: () => void;
  preferredArtistsCount?: number;
  onSelectPlaylist: (playlist: SavedPlaylist) => void;
  communityPlaylists?: SavedPlaylist[];
  onLikePlaylist?: (id: string) => void;
  totalSongsCount?: number;
  allSongs?: Song[];
  preferredArtists?: string[];
  currentPlayingSong?: Song | null;
  isPlayingAudio?: boolean;
  onSelectSongPreview?: (song: Song) => void;
}

type BpmFilter = 'all' | 'under130' | '131to160' | 'over161';

function getBpmZoneStyle(bpm: number) {
  if (bpm <= 130) {
    return {
      softBg: 'bg-[#C4FF00]/18 dark:bg-[#C4FF00]/14',
      text: 'text-[#3F6212] dark:text-[#C4FF00]',
      badgeBg: 'bg-[#C4FF00] text-black',
      accent: '#C4FF00',
    };
  }
  if (bpm <= 160) {
    return {
      softBg: 'bg-[#3B82F6]/12 dark:bg-[#3B82F6]/16',
      text: 'text-[#2563EB] dark:text-[#60A5FA]',
      badgeBg: 'bg-[#3B82F6] text-white',
      accent: '#3B82F6',
    };
  }
  return {
    softBg: 'bg-[#FF4B4B]/12 dark:bg-[#FF4B4B]/16',
    text: 'text-[#DC2626] dark:text-[#FF6B6B]',
    badgeBg: 'bg-[#FF4B4B] text-white',
    accent: '#FF4B4B',
  };
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  isDark,
  onToggleTheme,
  lang,
  onToggleLang,
  onStart,
  onOpenArtistSelect,
  preferredArtistsCount = 0,
  onSelectPlaylist,
  communityPlaylists = [],
  onLikePlaylist,
  totalSongsCount = 22019,
  allSongs = [],
  preferredArtists = [],
  currentPlayingSong = null,
  isPlayingAudio = false,
  onSelectSongPreview,
}) => {
  const [activeFilter, setActiveFilter] = useState<BpmFilter>('all');
  const [userLikedSet, setUserLikedSet] = useState<Set<string>>(new Set());

  const todayDateStr = useMemo(() => {
    try {
      return new Date()
        .toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
        })
        .toUpperCase();
    } catch {
      return lang === 'ko' ? '오늘의 케이던스' : 'TODAY';
    }
  }, [lang]);

  // Server PATCH /api/playlists only supports +1 like, so allow liking once per session
  const handleLike = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (userLikedSet.has(id)) return;
    playPopSound();

    setUserLikedSet((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    onLikePlaylist?.(id);
  };

  const filteredPlaylists = useMemo(() => {
    return communityPlaylists.filter((pl) => {
      if (activeFilter === 'under130') return pl.bpm <= 130;
      if (activeFilter === '131to160') return pl.bpm > 130 && pl.bpm <= 160;
      if (activeFilter === 'over161') return pl.bpm > 160;
      return true;
    });
  }, [communityPlaylists, activeFilter]);

  // Single-pass O(N) top-16 selection
  const songsPool = useMemo(() => {
    let source: Song[] = [];
    if (allSongs && allSongs.length > 0) {
      source = allSongs;
    } else if (communityPlaylists && communityPlaylists.length > 0) {
      source = communityPlaylists.flatMap((p) => p.songs || []);
    }

    if (source.length === 0) return [];

    const prefLower = (preferredArtists || []).map((pa) => pa.toLowerCase());
    const hasPrefs = prefLower.length > 0;
    const seen = new Set<string>();
    const topK: { song: Song; score: number }[] = [];

    for (let i = 0; i < source.length; i++) {
      const song = source[i];
      const bpm = getSongBpm(song) || 150;
      if (activeFilter === 'under130' && bpm > 130) continue;
      if (activeFilter === '131to160' && (bpm <= 130 || bpm > 160)) continue;
      if (activeFilter === 'over161' && bpm <= 160) continue;

      const key = getSongKey(song);
      if (seen.has(key)) continue;
      seen.add(key);

      let isPref = false;
      if (hasPrefs && song.artist) {
        const artistLower = song.artist.toLowerCase();
        for (let j = 0; j < prefLower.length; j++) {
          if (artistLower.includes(prefLower[j])) {
            isPref = true;
            break;
          }
        }
      }

      const pop = song.popularity_score || song.running_score || 0;
      const score = (isPref ? 100000 : 0) + pop;

      if (topK.length < 16) {
        topK.push({ song, score });
        if (topK.length === 16) {
          topK.sort((a, b) => b.score - a.score);
        }
      } else if (score > topK[15].score) {
        topK[15] = { song, score };
        topK.sort((a, b) => b.score - a.score);
      }
    }

    topK.sort((a, b) => b.score - a.score);
    return topK.map((item) => item.song);
  }, [allSongs, communityPlaylists, activeFilter, preferredArtists]);

  const songColumns = useMemo(() => {
    const cols: Song[][] = [];
    for (let i = 0; i < songsPool.length; i += 4) {
      cols.push(songsPool.slice(i, i + 4));
    }
    return cols;
  }, [songsPool]);

  return (
    <div className="flex flex-col select-none px-5 pt-4 pb-6 space-y-7">
      {/* Apple HIG Large Title Navigation Header */}
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.04em] uppercase text-muted-foreground mb-1">
            {todayDateStr}
          </p>
          <h1 className="text-[34px] font-bold tracking-[-0.025em] leading-none text-foreground font-display">
            {lang === 'ko' ? '홈' : 'Home'}
          </h1>
        </div>

        <div className="flex items-center gap-2 pb-0.5">
          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={() => {
              playPopSound();
              onToggleLang();
            }}
            className="text-[12px] font-semibold text-foreground"
            aria-label="언어 전환 / Language toggle"
            title="한국어 / English"
          >
            {lang === 'ko' ? 'EN' : 'KO'}
          </Button>

          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

          {onOpenArtistSelect && (
            <Button
              type="button"
              variant="glass"
              size="icon"
              onClick={() => {
                playPopSound(true);
                onOpenArtistSelect();
              }}
              aria-label="최애 아티스트 취향 설정"
              title={lang === 'ko' ? '최애 아티스트 취향 설정' : 'Artist Taste Profile'}
            >
              {preferredArtistsCount > 0 ? (
                <span className="text-[12px] font-bold tabular-nums text-[#3F6212] dark:text-[#C4FF00]">
                  {preferredArtistsCount}
                </span>
              ) : (
                <Sparkles className="w-4 h-4 text-[#3F6212] dark:text-[#C4FF00]" />
              )}
            </Button>
          )}
        </div>
      </header>

      {/* Section 1: Apple Music Editorial Feature Cards (2-Column Grid) */}
      <section className="space-y-3">
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-foreground font-display">
          {lang === 'ko' ? '맞춤 추천' : 'Top Picks for You'}
        </h2>

        <div className="grid grid-cols-2 gap-3">
          {/* Card 1 — Create Cadence Mix (Apple Fitness+ luminous lime ambient card) */}
          <button
            type="button"
            onClick={() => {
              playTapKick(1);
              onStart();
            }}
            className="relative aspect-[4/4.85] w-full rounded-[22px] overflow-hidden text-left p-4 flex flex-col justify-between cursor-pointer group active:scale-[0.97] transition-transform shadow-[0_8px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            style={{
              background:
                'radial-gradient(120% 90% at 80% 10%, rgba(196, 255, 0, 0.34) 0%, rgba(34, 68, 14, 0.92) 48%, #0E170B 100%)',
            }}
          >
            {/* Subtle Apple Fitness concentric pace rings */}
            <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full border border-[#C4FF00]/20 pointer-events-none group-hover:scale-105 transition-transform duration-500" />
            <div className="absolute -right-2 -top-2 w-24 h-24 rounded-full border border-[#C4FF00]/25 pointer-events-none group-hover:scale-110 transition-transform duration-500" />

            <div className="relative z-10 flex items-center justify-between">
              <div className="w-9 h-9 rounded-[12px] bg-[#C4FF00] text-black flex items-center justify-center shadow-sm">
                <Activity className="w-5 h-5 stroke-[2.4]" />
              </div>
              <span className="w-7 h-7 rounded-full bg-white/12 backdrop-blur-md flex items-center justify-center text-white/90 group-hover:bg-[#C4FF00] group-hover:text-black transition-colors">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>

            <div className="relative z-10 space-y-1">
              <span className="inline-block text-[10px] font-semibold tracking-[0.04em] uppercase text-[#D9FF66]">
                {lang === 'ko' ? '케이던스 빌더' : 'CADENCE MIX'}
              </span>
              <div className="text-[17px] font-bold tracking-[-0.02em] text-white leading-snug font-display">
                {lang === 'ko' ? '러닝 플리 만들기' : 'Create Cadence Mix'}
              </div>
              <p className="text-[11.5px] font-medium text-white/70 leading-snug line-clamp-2 tabular-nums">
                {lang === 'ko'
                  ? `${totalSongsCount.toLocaleString()}곡 중 내 보폭 30곡`
                  : `30 tracks from ${totalSongsCount.toLocaleString()} songs`}
              </p>
            </div>
          </button>

          {/* Card 2 — Artist Taste Profile (Apple Music vivid cobalt/indigo ambient card) */}
          <button
            type="button"
            onClick={() => {
              playPopSound(true);
              onOpenArtistSelect?.();
            }}
            className="relative aspect-[4/4.85] w-full rounded-[22px] overflow-hidden text-left p-4 flex flex-col justify-between cursor-pointer group active:scale-[0.97] transition-transform shadow-[0_8px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            style={{
              background:
                'radial-gradient(120% 90% at 85% 12%, rgba(99, 102, 241, 0.45) 0%, rgba(30, 41, 96, 0.94) 50%, #0D1021 100%)',
            }}
          >
            <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />
            <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full border border-white/10 pointer-events-none group-hover:scale-105 transition-transform duration-500" />

            <div className="relative z-10 flex items-center justify-between">
              <div className="w-9 h-9 rounded-[12px] bg-white/15 backdrop-blur-md border border-white/15 text-white flex items-center justify-center">
                <Sparkles className="w-[18px] h-[18px] text-sky-300" />
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/12 backdrop-blur-md text-[10px] font-semibold tabular-nums text-white/90">
                {preferredArtistsCount > 0 ? `${preferredArtistsCount}` : 'PICK'}
              </span>
            </div>

            <div className="relative z-10 space-y-1">
              <span className="inline-block text-[10px] font-semibold tracking-[0.04em] uppercase text-sky-300">
                {lang === 'ko' ? '취향 프로필' : 'TASTE PROFILE'}
              </span>
              <div className="text-[17px] font-bold tracking-[-0.02em] text-white leading-snug font-display">
                {lang === 'ko' ? '최애 아티스트 고르기' : 'Favorite Artists'}
              </div>
              <p className="text-[11.5px] font-medium text-white/70 leading-snug line-clamp-2 tabular-nums">
                {preferredArtistsCount > 0
                  ? lang === 'ko'
                    ? `${preferredArtistsCount}팀의 취향이 반영 중`
                    : `${preferredArtistsCount} favorite artists active`
                  : lang === 'ko'
                  ? '좋아하는 아티스트로 믹스 개인화'
                  : 'Personalize your running mix'}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Section 2: Favourite Cadence Hits — Apple Music 4-Row Horizontal Grouped Track Grid */}
      <section className="space-y-3">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-foreground font-display flex items-center gap-1">
              <span>{lang === 'ko' ? '인기 러닝 트랙' : 'Cadence Hits'}</span>
              <ChevronRight className="w-5 h-5 text-muted-foreground/70" />
            </h2>
          </div>

          {/* Crisp iOS Pill Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 -mx-5 px-5">
            {(
              [
                { id: 'all', label: lang === 'ko' ? '전체' : 'All', dot: null },
                { id: 'under130', label: '~130 BPM', dot: '#84CC16' },
                { id: '131to160', label: '131~160 BPM', dot: '#3B82F6' },
                { id: 'over161', label: '161+ BPM', dot: '#FF4B4B' },
              ] as { id: BpmFilter; label: string; dot: string | null }[]
            ).map((f) => (
              <Button
                key={f.id}
                type="button"
                variant={activeFilter === f.id ? 'pillActive' : 'pill'}
                size="pill"
                aria-pressed={activeFilter === f.id}
                onClick={() => {
                  playPopSound();
                  setActiveFilter(f.id);
                }}
                className="gap-1.5"
              >
                {f.dot && (
                  <span
                    className="w-2 h-2 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: f.dot }}
                  />
                )}
                <span>{f.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {songColumns.length > 0 ? (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 scrollbar-none -mx-5 px-5 py-0.5">
            {songColumns.map((col, colIdx) => (
              <Card
                key={colIdx}
                className="w-[87%] shrink-0 snap-start p-2 rounded-[20px]"
              >
                {col.map((song, rowIdx) => {
                  const songKey = getSongKey(song);
                  const bpm = getSongBpm(song) || 150;
                  const zoneStyle = getBpmZoneStyle(bpm);
                  const isCurrentTrack =
                    !!currentPlayingSong && getSongKey(currentPlayingSong) === songKey;
                  const isPlaying = isCurrentTrack && isPlayingAudio;

                  return (
                    <button
                      key={songKey || `${colIdx}-${rowIdx}`}
                      type="button"
                      onClick={() => {
                        playPopSound();
                        onSelectSongPreview?.(song);
                      }}
                      className={`w-full text-left flex items-center gap-3 p-2 rounded-[14px] group cursor-pointer transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isCurrentTrack
                          ? zoneStyle.softBg
                          : 'hover:bg-black/[0.035] dark:hover:bg-white/[0.05] active:bg-black/[0.05] dark:active:bg-white/[0.07]'
                      }`}
                    >
                      {/* Album Artwork (Apple Music 48px rounded-[10px]) */}
                      <div className="w-12 h-12 rounded-[10px] overflow-hidden relative shrink-0 bg-secondary ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                        {song.cover_url ? (
                          <Image
                            src={getSizedCoverUrl(song.cover_url, 100)}
                            alt={song.title}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <Music2 className="w-5 h-5" />
                          </div>
                        )}

                        <div
                          className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                            isPlaying
                              ? 'bg-black/45 opacity-100'
                              : 'bg-black/35 opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isPlaying ? (
                            <Pause
                              className="w-4 h-4 fill-current"
                              style={{ color: zoneStyle.accent }}
                            />
                          ) : (
                            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                          )}
                        </div>
                      </div>

                      {/* Song Info + Classic iOS Inset Separator */}
                      <div
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2 py-0.5 ${
                          rowIdx < col.length - 1 && !isCurrentTrack
                            ? 'after:content-[""] after:absolute after:bottom-0 after:left-[68px] after:right-2 after:h-px after:bg-border/60'
                            : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`text-[14.5px] font-semibold tracking-[-0.01em] truncate leading-snug ${
                              isCurrentTrack ? zoneStyle.text : 'text-foreground'
                            }`}
                          >
                            {getSongTitle(song, lang)}
                          </h3>
                          <p className="text-[12.5px] font-normal text-muted-foreground truncate mt-0.5 leading-tight">
                            {getSongArtist(song, lang)}
                          </p>
                        </div>

                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${zoneStyle.softBg} ${zoneStyle.text}`}
                        >
                          {bpm}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-7 text-center border-dashed">
            <p className="text-[13px] font-medium text-muted-foreground">
              {lang === 'ko'
                ? '해당 BPM 조건의 트랙이 없습니다'
                : 'No tracks found in this BPM range'}
            </p>
          </Card>
        )}
      </section>

      {/* Section 3: Community Cadence Mixes — Apple Music Square Cover Carousel */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-foreground font-display flex items-center gap-1">
            <span>{lang === 'ko' ? '실시간 러닝 플리' : 'Community Mixes'}</span>
            <ChevronRight className="w-5 h-5 text-muted-foreground/70" />
          </h2>
          <span className="text-[12px] font-semibold tabular-nums text-muted-foreground">
            {filteredPlaylists.length} {lang === 'ko' ? '개' : 'mixes'}
          </span>
        </div>

        {filteredPlaylists.length > 0 ? (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 scrollbar-none -mx-5 px-5 pb-1">
            {filteredPlaylists.map((pl) => {
              const cover = getPlaylistCoverUrl(pl.bpm);
              const isLiked = userLikedSet.has(pl.id);
              const zoneStyle = getBpmZoneStyle(pl.bpm);

              return (
                <div
                  key={pl.id}
                  onClick={() => {
                    playPopSound();
                    onSelectPlaylist(pl);
                  }}
                  className="w-[154px] shrink-0 snap-start cursor-pointer group"
                >
                  <div className="w-[154px] h-[154px] rounded-[18px] overflow-hidden relative bg-zinc-900 ring-1 ring-black/[0.06] dark:ring-white/[0.1] shadow-[0_6px_20px_rgba(0,0,0,0.09)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)] group-hover:scale-[1.02] transition-transform duration-200">
                    <Image src={cover} alt={pl.name} fill sizes="154px" className="object-cover" />

                    <div className="absolute top-2.5 left-2.5">
                      <span
                        className={`text-[10.5px] font-bold tabular-nums px-2 py-0.5 rounded-full ${zoneStyle.badgeBg} shadow-sm`}
                      >
                        {pl.bpm} BPM
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleLike(pl.id, e)}
                      aria-label={`${pl.name} ${lang === 'ko' ? '좋아요' : 'like'} (${pl.likes})`}
                      aria-pressed={isLiked}
                      className={`absolute bottom-2.5 right-2.5 min-h-[28px] px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums flex items-center gap-1 backdrop-blur-md transition-all active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isLiked
                          ? 'bg-rose-500 text-white'
                          : 'bg-black/55 text-white/95 hover:bg-black/75 border border-white/15'
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 ${
                          isLiked ? 'fill-white text-white' : 'text-white'
                        }`}
                      />
                      <span>{pl.likes}</span>
                    </button>
                  </div>

                  <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-foreground truncate mt-2 leading-snug">
                    {pl.name}
                  </h3>
                  <p className="text-[12px] font-normal text-muted-foreground truncate tabular-nums mt-0.5">
                    {pl.author} · {pl.songs.length}
                    {lang === 'ko' ? '곡' : ' tracks'}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <Card className="w-full py-10 text-center border-dashed">
            <p className="text-[13px] font-medium text-muted-foreground">
              {lang === 'ko'
                ? '해당 BPM 조건의 플레이리스트가 없어요'
                : 'No playlists in this BPM range'}
            </p>
          </Card>
        )}
      </section>
    </div>
  );
};
