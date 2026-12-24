'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  RotateCw,
  Play,
  Pause,
  X,
  Plus,
  Sparkles,
  Music,
  ExternalLink,
  BookmarkCheck,
  BookmarkPlus,
  Edit2,
  Check,
  Share2,
} from 'lucide-react';
import { Song, GenreTag, AppLanguage, SavedPlaylist, getSongTitle, getSongArtist, getSongKey, getSizedCoverUrl } from '@/types/song';
import { getPlaylistCoverUrl, getSongBpm, getBpmZoneLabel, getBpmZoneColor, getReadableZoneColor } from '@/lib/playlistGenerator';
import { getExpandedArtistSets, getSongArtistMatchTier } from '@/lib/artistClusters';
import {
  getYouTubeMusicUrl,
  getSpotifyUrl,
  getAppleMusicUrl,
  getMelonUrl,
  getBugsUrl,
} from '@/lib/platformExport';
import { ExportModal } from './ExportModal';
import { playSuccessFanfare } from '@/lib/soundEffects';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface PlaylistScreenProps {
  targetBpm: number;
  selectedCategories: GenreTag[];
  playlist: Song[];
  recommendedSongs: Song[];
  currentPlayingSong: Song | null;
  isPlayingAudio: boolean;
  onPlaySong: (song: Song) => void;
  onToggleContinuousPlay: () => void;
  onRemoveSong: (songKey: string) => void;
  onAddSong: (song: Song) => void;
  onReshuffle: () => void;
  onRefreshRecommendations: () => void;
  onBack: () => void;
  isDark: boolean;
  showToast: (text: string, type?: 'info' | 'success' | 'warning') => void;
  lang: AppLanguage;
  initialPlaylistName?: string;
  onSavedToFeed?: (playlist: SavedPlaylist) => void;
  preferredArtists?: string[];
  onOpenArtistSelect?: () => void;
}

const CATEGORY_NAMES: Record<AppLanguage, Record<GenreTag, string>> = {
  ko: {
    hiphop: '힙합',
    rock: '락',
    kpop: '케이팝',
    band: '밴드',
    edm: '이디엠',
    pop: '팝',
    jpop: '제이팝',
  },
  en: {
    hiphop: 'Hip-Hop',
    rock: 'Rock',
    kpop: 'K-Pop',
    band: 'Band',
    edm: 'EDM',
    pop: 'Pop',
    jpop: 'J-Pop',
  },
};

export const PlaylistScreen: React.FC<PlaylistScreenProps> = ({
  targetBpm,
  selectedCategories,
  playlist,
  recommendedSongs,
  currentPlayingSong,
  isPlayingAudio,
  onPlaySong,
  onToggleContinuousPlay,
  onRemoveSong,
  onAddSong,
  onReshuffle,
  onRefreshRecommendations,
  onBack,
  isDark,
  showToast,
  lang,
  initialPlaylistName,
  onSavedToFeed,
  preferredArtists = [],
  onOpenArtistSelect,
}) => {
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [expandedSongKey, setExpandedSongKey] = useState<string | null>(null);

  const defaultTitle =
    initialPlaylistName ||
    (lang === 'ko' ? `PULSE ${targetBpm} BPM 러닝 믹스` : `PULSE ${targetBpm} BPM Mix`);
  const [playlistTitle, setPlaylistTitle] = useState(defaultTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isSavingToFeed, setIsSavingToFeed] = useState(false);
  const [hasSavedToFeed, setHasSavedToFeed] = useState(false);

  useEffect(() => {
    if (initialPlaylistName) {
      setPlaylistTitle(initialPlaylistName);
    }
  }, [initialPlaylistName]);

  const coverUrl = getPlaylistCoverUrl(targetBpm);
  const zone = getBpmZoneLabel(targetBpm);
  const zoneColor = getBpmZoneColor(targetBpm);
  const readableZoneColor = getReadableZoneColor(targetBpm, isDark);
  const isLimeZone = targetBpm <= 130;

  const heroAmbientGlow = isLimeZone
    ? isDark
      ? 'rgba(196, 255, 0, 0.16)'
      : 'rgba(132, 204, 22, 0.14)'
    : targetBpm <= 160
    ? isDark
      ? 'rgba(59, 130, 246, 0.20)'
      : 'rgba(59, 130, 246, 0.12)'
    : isDark
    ? 'rgba(255, 75, 75, 0.20)'
    : 'rgba(255, 75, 75, 0.12)';

  const artistSets = useMemo(
    () => (preferredArtists.length > 0 ? getExpandedArtistSets(preferredArtists) : null),
    [preferredArtists]
  );

  const totalDurationSec = useMemo(() => {
    return playlist.reduce((sum, s) => sum + (s.duration_sec || 210), 0);
  }, [playlist]);

  const durationFormatted = useMemo(() => {
    const hours = Math.floor(totalDurationSec / 3600);
    const mins = Math.floor((totalDurationSec % 3600) / 60);
    if (lang === 'en') {
      if (hours > 0) return `${hours}h ${mins}m`;
      return `${mins}m`;
    }
    if (hours > 0) {
      return `${hours}시간 ${mins}분`;
    }
    return `${mins}분`;
  }, [totalDurationSec, lang]);

  const handleReshuffleClick = () => {
    setIsShuffling(true);
    try {
      confetti({
        particleCount: 25,
        spread: 50,
        origin: { y: 0.35 },
        colors: ['#C4FF00', '#3B82F6', '#FF4B4B', '#FFFFFF'],
        disableForReducedMotion: true,
      });
    } catch {
      // ignore
    }

    onReshuffle();
    setTimeout(() => setIsShuffling(false), 600);
  };

  const handleSaveToFeed = async () => {
    if (!playlist.length || isSavingToFeed) return;

    try {
      setIsSavingToFeed(true);
      const nameToSave = playlistTitle.trim() || defaultTitle;

      const res = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameToSave,
          author: lang === 'ko' ? 'PULSE 러너' : 'PULSE Runner',
          bpm: targetBpm,
          categories: selectedCategories,
          songs: playlist,
        }),
      });

      if (res.status === 429) {
        const retry = Math.min(120, Math.max(5, parseInt(res.headers.get('Retry-After') || '15', 10) || 15));
        window.location.href = `/rate-limit?retry=${retry}`;
        return;
      }

      if (!res.ok) {
        throw new Error('피드 저장에 실패했습니다');
      }

      const data = await res.json();
      setHasSavedToFeed(true);

      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.4 },
          colors: ['#C4FF00', '#3B82F6', '#FF4B4B', '#FFFFFF'],
        });
      } catch {
        // ignore
      }
      playSuccessFanfare();

      showToast(
        lang === 'ko'
          ? '내 플레이리스트가 홈 피드에 저장되었어요!'
          : 'Saved to the community feed!',
        'success'
      );

      if (data.playlist && onSavedToFeed) {
        onSavedToFeed(data.playlist);
      }
    } catch (err) {
      console.error(err);
      showToast(
        lang === 'ko' ? '저장 중 오류가 발생했습니다.' : 'Failed to save playlist.',
        'warning'
      );
    } finally {
      setIsSavingToFeed(false);
    }
  };

  const toggleSongLinks = (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedSongKey((prev) => (prev === key ? null : key));
  };

  const genreSummaryText = useMemo(() => {
    if (selectedCategories.length === 0) {
      return lang === 'ko' ? '전체 장르' : 'All Genres';
    }
    return selectedCategories.map((c) => CATEGORY_NAMES[lang][c] || c).join(' · ');
  }, [selectedCategories, lang]);

  return (
    <div className="flex flex-col pb-6 relative">
      {/* Subtle Apple Music ambient zone-tinted wash behind hero */}
      <div
        className="pointer-events-none absolute top-0 inset-x-0 h-[340px]"
        style={{
          background: `radial-gradient(90% 75% at 50% 0%, ${heroAmbientGlow} 0%, transparent 100%)`,
        }}
      />

      {/* Sticky Translucent Navigation Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-5 pt-3 pb-2.5 bg-background/75 backdrop-blur-2xl border-b border-black/[0.04] dark:border-white/[0.07]">
        <Button
          type="button"
          variant="glass"
          size="icon"
          onClick={onBack}
          aria-label={lang === 'ko' ? '뒤로 가기' : 'Back'}
        >
          <ChevronLeft className="w-5 h-5 -ml-0.5" />
        </Button>

        <span className="text-[13px] font-semibold text-muted-foreground tabular-nums">
          {targetBpm} BPM · {playlist.length}
          {lang === 'ko' ? '곡' : ' tracks'}
        </span>

        <Button
          type="button"
          variant="glass"
          size="icon"
          onClick={() => setIsExportModalOpen(true)}
          aria-label={lang === 'ko' ? '플레이리스트 공유 및 내보내기' : 'Export and share mix'}
        >
          <Share2 className="w-[17px] h-[17px]" />
        </Button>
      </header>

      {/* Main Content */}
      <main className="px-5 pt-5 relative z-10">
        {/* Hero Apple Music Square Artwork */}
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <button
              type="button"
              onClick={onToggleContinuousPlay}
              aria-label={lang === 'ko' ? '클릭하여 연속 재생' : 'Toggle continuous play'}
              className="w-[188px] h-[188px] rounded-[22px] overflow-hidden relative group cursor-pointer bg-zinc-900 ring-1 ring-black/[0.08] dark:ring-white/[0.14] shadow-[0_18px_44px_rgba(0,0,0,0.18)] dark:shadow-[0_22px_50px_rgba(0,0,0,0.65)] active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Image
                src={coverUrl}
                alt={`PULSE ${targetBpm} BPM Cover`}
                fill
                sizes="188px"
                priority
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {isPlayingAudio && (
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <div className="px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center gap-1.5 shadow-md">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: zoneColor }}
                    />
                    <span className="text-[11px] font-semibold tracking-wide text-white">
                      PLAYING
                    </span>
                  </div>
                </div>
              )}
            </button>

            {/* Crisp Floating BPM Corner Pill */}
            <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-zinc-950/92 text-white border border-white/15 shadow-lg flex items-center gap-1.5 pointer-events-none whitespace-nowrap">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: zoneColor }}
              />
              <span className="text-[12px] font-bold tabular-nums font-display tracking-tight">
                {targetBpm} BPM
              </span>
            </div>
          </div>

          {/* Centered Title */}
          <div className="mt-6 w-full px-2">
            {isEditingTitle ? (
              <div className="inline-flex items-center gap-2 max-w-full">
                <Input
                  type="text"
                  autoFocus
                  aria-label={lang === 'ko' ? '플레이리스트 이름' : 'Playlist title'}
                  value={playlistTitle}
                  onChange={(e) => setPlaylistTitle(e.target.value)}
                  onBlur={() => setIsEditingTitle(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setIsEditingTitle(false);
                  }}
                  className="h-10 px-3 rounded-[12px] border-2 border-ring text-[18px] font-bold font-display text-center"
                />
                <Button
                  type="button"
                  variant="brand"
                  size="icon-sm"
                  aria-label={lang === 'ko' ? '이름 저장' : 'Save title'}
                  onClick={() => setIsEditingTitle(false)}
                  className="rounded-[12px]"
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingTitle(true)}
                className="group inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity max-w-full rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title={lang === 'ko' ? '클릭하여 이름 수정' : 'Click to edit title'}
              >
                <h1 className="text-[22px] font-bold tracking-[-0.02em] text-foreground leading-snug truncate font-display">
                  {playlistTitle}
                </h1>
                <Edit2 className="w-3.5 h-3.5 text-muted-foreground/70 group-hover:text-foreground shrink-0 transition-colors" />
              </button>
            )}

            <p className="text-[13px] font-medium text-muted-foreground mt-1 tabular-nums">
              <span style={{ color: readableZoneColor }} className="font-semibold">
                {genreSummaryText}
              </span>
              {' · '}
              {durationFormatted}
              {' · '}
              {zone.label.split(' ')[0]}
            </p>
          </div>
        </div>

        {/* Apple Music Two Side-by-Side Primary Action Buttons */}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <Button
            type="button"
            size="default"
            onClick={onToggleContinuousPlay}
            className={`w-full h-12 rounded-[14px] text-[14.5px] font-semibold ${
              isPlayingAudio ? 'bg-zinc-900 dark:bg-zinc-800 border hover:bg-zinc-800' : ''
            }`}
            style={
              isPlayingAudio
                ? { borderColor: `${zoneColor}80`, color: zoneColor }
                : { backgroundColor: zoneColor, color: isLimeZone ? '#000000' : '#FFFFFF' }
            }
          >
            {isPlayingAudio ? (
              <>
                <Pause className="w-4 h-4 fill-current shrink-0" />
                <span>{lang === 'ko' ? '일시 정지' : 'Pause'}</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current ml-0.5 shrink-0" />
                <span>{lang === 'ko' ? '연속 재생' : 'Play'}</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="default"
            onClick={() => setIsExportModalOpen(true)}
            className="w-full h-12 rounded-[14px] text-[14.5px] font-semibold bg-card border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <Share2 className="w-4 h-4 shrink-0" style={{ color: readableZoneColor }} />
            <span>{lang === 'ko' ? '플리 내보내기' : 'Export'}</span>
          </Button>
        </div>

        {/* Clean 3-Action iOS Utility Strip */}
        <Card className="mt-4 p-1.5 rounded-[18px] grid grid-cols-3 divide-x divide-border/70">
          <button
            type="button"
            onClick={handleSaveToFeed}
            disabled={isSavingToFeed}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-l-[14px] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {hasSavedToFeed ? (
              <BookmarkCheck className="w-[18px] h-[18px] text-[#3F6212] dark:text-[#C4FF00]" />
            ) : (
              <BookmarkPlus className="w-[18px] h-[18px] text-foreground/80" />
            )}
            <span className="text-[11px] font-medium text-muted-foreground">
              {hasSavedToFeed
                ? lang === 'ko'
                  ? '저장됨'
                  : 'Saved'
                : lang === 'ko'
                ? '피드 저장'
                : 'Save'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenArtistSelect}
            disabled={!onOpenArtistSelect}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] active:scale-[0.97] transition-all cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Sparkles className="w-[18px] h-[18px]" style={{ color: readableZoneColor }} />
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              {preferredArtists.length > 0
                ? lang === 'ko'
                  ? `취향 ${preferredArtists.length}팀`
                  : `${preferredArtists.length} Artists`
                : lang === 'ko'
                ? '취향 설정'
                : 'Artists'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleReshuffleClick}
            disabled={isShuffling}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-r-[14px] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <motion.div
              animate={isShuffling ? { rotate: 360 } : { rotate: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
            >
              <RotateCw className="w-[18px] h-[18px] text-foreground/80" />
            </motion.div>
            <span className="text-[11px] font-medium text-muted-foreground">
              {lang === 'ko' ? '순서 섞기' : 'Shuffle'}
            </span>
          </button>
        </Card>

        {/* Cadence Set List — Apple Music Inset Grouped Tracklist */}
        <section className="mt-7">
          <div className="flex items-center justify-between mb-3 px-1">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-foreground font-display">
              {lang === 'ko' ? '케이던스 셋리스트' : 'Set List'}
            </h2>
            <span className="text-[12px] font-semibold tabular-nums text-muted-foreground">
              {playlist.length} {lang === 'ko' ? '곡' : 'tracks'}
            </span>
          </div>

          {playlist.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <p className="text-[14px] font-medium text-muted-foreground mb-4 tabular-nums">
                {lang === 'ko'
                  ? `선택한 장르에 ${targetBpm} ± 2 BPM 곡이 없어요`
                  : `No tracks found in ${targetBpm} ± 2 BPM`}
              </p>
              <Button type="button" variant="brand" size="sm" onClick={onBack}>
                {lang === 'ko' ? '다른 장르나 BPM 선택하기' : 'Pick another genre or BPM'}
              </Button>
            </Card>
          ) : (
            <Card className="overflow-hidden divide-y divide-border/60 rounded-[20px]">
              <AnimatePresence mode="popLayout">
                {playlist.map((song, index) => {
                  const songKey = getSongKey(song);
                  const songBpm = getSongBpm(song);
                  const songZoneColor = getBpmZoneColor(songBpm);
                  const readableSongColor = getReadableZoneColor(songBpm, isDark);
                  const isPlayingThis =
                    !!currentPlayingSong && getSongKey(currentPlayingSong) === songKey && isPlayingAudio;
                  const isExpanded = expandedSongKey === songKey;

                  const displayTitle = getSongTitle(song, lang);
                  const displayArtist = getSongArtist(song, lang);
                  const artistTier = getSongArtistMatchTier(song, artistSets);

                  return (
                    <motion.div
                      key={songKey}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="flex flex-col transition-colors duration-150 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                      style={isPlayingThis ? { backgroundColor: `${songZoneColor}14` } : undefined}
                    >
                      <div className="flex items-center justify-between px-3 py-2.5 gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-5 text-center text-[12px] font-medium text-muted-foreground tabular-nums shrink-0">
                            {index + 1}
                          </span>

                          {/* Artwork (Apple Music 44x44 rounded-[8px]) */}
                          <button
                            type="button"
                            onClick={() => onPlaySong(song)}
                            aria-label={`${displayTitle} 미리듣기 재생`}
                            className="relative w-11 h-11 rounded-[8px] overflow-hidden shrink-0 bg-secondary ring-1 ring-black/[0.06] dark:ring-white/[0.08] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {song.cover_url ? (
                              <Image
                                src={getSizedCoverUrl(song.cover_url, 100)}
                                alt={displayTitle}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                <Music className="w-4 h-4" />
                              </div>
                            )}

                            <div
                              className={`absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity ${
                                isPlayingThis
                                  ? 'opacity-100 bg-black/55'
                                  : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {isPlayingThis ? (
                                <Pause
                                  className="w-4 h-4 fill-current"
                                  style={{ color: songZoneColor }}
                                />
                              ) : (
                                <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                              )}
                            </div>
                          </button>

                          {/* Title & Artist */}
                          <div className="min-w-0 flex-1 pr-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-[14px] font-semibold tracking-[-0.01em] truncate leading-snug ${
                                  isPlayingThis ? '' : 'text-foreground'
                                }`}
                                style={isPlayingThis ? { color: readableSongColor } : undefined}
                              >
                                {displayTitle}
                              </span>

                              {isPlayingThis && (
                                <div className="flex items-end gap-[2px] h-3 w-3 shrink-0">
                                  <motion.span
                                    className="w-0.5 rounded-full"
                                    style={{ backgroundColor: readableSongColor }}
                                    animate={{ height: ['25%', '100%', '40%', '85%', '25%'] }}
                                    transition={{ repeat: Infinity, duration: 0.8, ease: 'easeInOut' }}
                                  />
                                  <motion.span
                                    className="w-0.5 rounded-full"
                                    style={{ backgroundColor: readableSongColor }}
                                    animate={{ height: ['85%', '30%', '100%', '50%', '85%'] }}
                                    transition={{ repeat: Infinity, duration: 0.65, ease: 'easeInOut', delay: 0.1 }}
                                  />
                                  <motion.span
                                    className="w-0.5 rounded-full"
                                    style={{ backgroundColor: readableSongColor }}
                                    animate={{ height: ['40%', '95%', '25%', '70%', '40%'] }}
                                    transition={{ repeat: Infinity, duration: 0.75, ease: 'easeInOut', delay: 0.2 }}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground truncate mt-0.5 leading-tight">
                              {artistTier === 'selected' && (
                                <Badge variant="brandSoft" size="sm" className="px-1.5 py-0 text-[10px]">
                                  {lang === 'ko' ? '최애' : 'PICK'}
                                </Badge>
                              )}
                              {artistTier === 'related' && (
                                <Badge size="sm" className="px-1.5 py-0 text-[10px]">
                                  {lang === 'ko' ? '연관' : 'VIBE'}
                                </Badge>
                              )}
                              <span className="truncate">{displayArtist}</span>
                            </div>
                          </div>
                        </div>

                        {/* Right Controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                            style={{
                              backgroundColor: `${songZoneColor}1C`,
                              color: readableSongColor,
                            }}
                          >
                            {songBpm}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => toggleSongLinks(songKey, e)}
                            aria-expanded={isExpanded}
                            aria-label={`${displayTitle} 음원사이트 바로가기`}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              isExpanded
                                ? 'bg-foreground text-background'
                                : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                            }`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveSong(songKey)}
                            aria-label={`${displayTitle} 목록에서 삭제`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Expandable Platform Links */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="bg-secondary/50 border-t border-border/60 px-3.5 py-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11.5px] font-semibold"
                          >
                            <a
                              href={getYouTubeMusicUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-full bg-red-500/12 hover:bg-red-500/20 text-red-600 dark:text-red-400 shrink-0 transition-colors"
                            >
                              유튜브뮤직
                            </a>
                            <a
                              href={getSpotifyUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 shrink-0 transition-colors"
                            >
                              Spotify
                            </a>
                            <a
                              href={getAppleMusicUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-full bg-pink-500/12 hover:bg-pink-500/20 text-pink-600 dark:text-pink-400 shrink-0 transition-colors"
                            >
                              Apple Music
                            </a>
                            <a
                              href={getMelonUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-full bg-lime-500/12 hover:bg-lime-500/20 text-lime-700 dark:text-lime-400 shrink-0 transition-colors"
                            >
                              멜론
                            </a>
                            <a
                              href={getBugsUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-full bg-orange-500/12 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 shrink-0 transition-colors"
                            >
                              벅스
                            </a>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </Card>
          )}
        </section>

        {/* Recommended Tracks Section */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-3 px-1 gap-2">
            <div>
              <h3 className="text-[20px] font-bold tracking-[-0.02em] text-foreground font-display">
                {lang === 'ko' ? '추천 트랙 추가' : 'Recommended Tracks'}
              </h3>
              <p className="text-[12px] text-muted-foreground mt-0.5">
                {lang === 'ko'
                  ? '현재 BPM에 맞는 곡을 바로 담아보세요'
                  : 'Tap + to add cadence-matched tracks'}
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRefreshRecommendations}
              className="shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{lang === 'ko' ? '새로고침' : 'Refresh'}</span>
            </Button>
          </div>

          {recommendedSongs.length === 0 ? (
            <Card className="p-6 text-center border-dashed">
              <p className="text-[13px] font-medium text-muted-foreground tabular-nums">
                {lang === 'ko'
                  ? `선택한 장르의 ${targetBpm} ± 2 BPM 곡이 모두 담겨 있어요`
                  : `All matching tracks for ${targetBpm} ± 2 BPM are added`}
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden divide-y divide-border/60 rounded-[20px]">
              <AnimatePresence mode="popLayout">
                {recommendedSongs.map((song, index) => {
                  const songKey = getSongKey(song);
                  const songBpm = getSongBpm(song);
                  const recZoneColor = getBpmZoneColor(songBpm);
                  const readableRecColor = getReadableZoneColor(songBpm, isDark);
                  const isPlayingThis =
                    !!currentPlayingSong && getSongKey(currentPlayingSong) === songKey && isPlayingAudio;
                  const recTitle = getSongTitle(song, lang);
                  const recArtist = getSongArtist(song, lang);
                  const artistTier = getSongArtistMatchTier(song, artistSets);

                  return (
                    <motion.div
                      key={`rec-${songKey}-${index}`}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="flex items-center justify-between px-3 py-2.5 gap-2 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                      style={isPlayingThis ? { backgroundColor: `${recZoneColor}14` } : undefined}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onPlaySong(song)}
                          aria-label={`${recTitle} 미리듣기 재생`}
                          className="relative w-10 h-10 rounded-[8px] overflow-hidden shrink-0 bg-secondary ring-1 ring-black/[0.06] dark:ring-white/[0.08] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {song.cover_url ? (
                            <Image
                              src={getSizedCoverUrl(song.cover_url, 100)}
                              alt={recTitle}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                              <Music className="w-4 h-4" />
                            </div>
                          )}

                          <div
                            className={`absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity ${
                              isPlayingThis
                                ? 'opacity-100 bg-black/55'
                                : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isPlayingThis ? (
                              <Pause
                                className="w-3.5 h-3.5 fill-current"
                                style={{ color: recZoneColor }}
                              />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
                            )}
                          </div>
                        </button>

                        <div className="min-w-0 flex-1 pr-1">
                          <div
                            className={`text-[14px] font-semibold tracking-[-0.01em] truncate leading-snug ${
                              !isPlayingThis ? 'text-foreground' : ''
                            }`}
                            style={isPlayingThis ? { color: readableRecColor } : undefined}
                          >
                            {recTitle}
                          </div>
                          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground truncate mt-0.5 leading-tight">
                            {artistTier === 'selected' && (
                              <Badge variant="brandSoft" size="sm" className="px-1.5 py-0 text-[10px]">
                                {lang === 'ko' ? '최애' : 'PICK'}
                              </Badge>
                            )}
                            <span className="truncate">{recArtist}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                          style={{
                            backgroundColor: `${recZoneColor}1C`,
                            color: readableRecColor,
                          }}
                        >
                          {songBpm}
                        </span>

                        <motion.button
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => onAddSong(song)}
                          aria-label={`${recTitle} 플레이리스트에 추가`}
                          className="w-8 h-8 rounded-full bg-secondary hover:bg-[#C4FF00] hover:text-black text-foreground flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Plus className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </Card>
          )}
        </section>
      </main>

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        playlist={playlist}
        targetBpm={targetBpm}
        selectedCategories={selectedCategories}
        showToast={showToast}
        playlistName={playlistTitle}
        lang={lang}
        onPlaylistNameChange={(newName) => setPlaylistTitle(newName)}
      />
    </div>
  );
};
