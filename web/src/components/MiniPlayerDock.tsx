'use client';

import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, Music, FastForward, X } from 'lucide-react';
import { Song, AppLanguage, getSongTitle, getSongArtist, getSizedCoverUrl } from '@/types/song';
import { getSongBpm, getBpmZoneColor } from '@/lib/playlistGenerator';

export interface MiniPlayerDockProps {
  currentSong: Song | null;
  isPlaying: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  duration: number;
  onTogglePlay: () => void;
  onClose: () => void;
  onNext?: () => void;
  lang?: AppLanguage;
  onOpenPlaylist?: () => void;
  targetBpm?: number;
}

export const MiniPlayerDock: React.FC<MiniPlayerDockProps> = ({
  currentSong,
  isPlaying,
  audioRef,
  duration,
  onTogglePlay,
  onClose,
  onNext,
  lang = 'ko',
  onOpenPlaylist,
  targetBpm = 160,
}) => {
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = progressBarRef.current;
    const audio = audioRef.current;
    if (!bar) return;

    const updateProgress = () => {
      if (!audio) return;
      const total = audio.duration && isFinite(audio.duration) ? audio.duration : duration || 30;
      const ratio = total > 0 ? Math.min(1, Math.max(0, audio.currentTime / total)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };

    updateProgress();

    if (!isPlaying) return;

    let rafId: number;
    const tick = () => {
      updateProgress();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, currentSong, duration, audioRef]);

  const songBpm = currentSong ? getSongBpm(currentSong) || targetBpm : targetBpm;
  const songZoneColor = getBpmZoneColor(songBpm);
  const isLime = songBpm <= 130;
  const title = currentSong ? getSongTitle(currentSong, lang) : '';
  const artist = currentSong ? getSongArtist(currentSong, lang) : '';

  return (
    <AnimatePresence>
      {currentSong && (
        <div
          key="mini-player-dock"
          className="fixed bottom-[82px] inset-x-0 z-40 flex justify-center pointer-events-none px-4"
        >
          <motion.div
            initial={{ y: 18, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
            className="pointer-events-auto liquid-glass w-full max-w-[396px] h-[56px] pl-2.5 pr-2 rounded-[20px] flex items-center justify-between gap-2.5 relative overflow-hidden"
          >
            {/* Bottom 60fps hairline progress track */}
            <div className="absolute bottom-0 inset-x-3 h-[2px] bg-black/[0.06] dark:bg-white/[0.10] overflow-hidden rounded-full">
              <div
                ref={progressBarRef}
                className="w-full h-full origin-left rounded-full will-change-transform"
                style={{ transform: 'scaleX(0)', backgroundColor: songZoneColor }}
              />
            </div>

            {/* Album Artwork */}
            <button
              type="button"
              onClick={onOpenPlaylist}
              aria-label={`${title} - ${artist}`}
              className="w-10 h-10 rounded-[10px] overflow-hidden shrink-0 bg-secondary ring-1 ring-black/[0.08] dark:ring-white/[0.12] flex items-center justify-center relative shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {currentSong.cover_url ? (
                <Image
                  src={getSizedCoverUrl(currentSong.cover_url, 100)}
                  alt={title}
                  fill
                  className="object-cover"
                  unoptimized
                />
              ) : (
                <Music className="w-4 h-4 text-muted-foreground" />
              )}
            </button>

            {/* Track Info */}
            <button
              type="button"
              onClick={onOpenPlaylist}
              className="flex-1 min-w-0 text-left flex flex-col justify-center cursor-pointer select-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="text-[13.5px] font-semibold text-foreground truncate leading-snug tracking-[-0.01em]">
                {title}
              </div>
              <div className="text-[11.5px] font-medium text-muted-foreground truncate flex items-center gap-1.5 leading-tight mt-0.5">
                <span className="truncate">{artist}</span>
                <span className="opacity-45">·</span>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${
                    isLime ? 'text-[#4D7C0F] dark:text-[#C4FF00]' : ''
                  }`}
                  style={!isLime ? { color: songZoneColor } : undefined}
                >
                  {songBpm} BPM
                </span>
              </div>
            </button>

            {/* Controls */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? (lang === 'ko' ? '일시 정지' : 'Pause') : (lang === 'ko' ? '재생' : 'Play')}
                className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:bg-black/[0.06] dark:hover:bg-white/[0.1] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isPlaying ? (
                  <Pause className="w-[18px] h-[18px] fill-current" />
                ) : (
                  <Play className="w-[18px] h-[18px] fill-current ml-0.5" />
                )}
              </button>

              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  aria-label={lang === 'ko' ? '다음 곡' : 'Next track'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:bg-black/[0.06] dark:hover:bg-white/[0.1] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <FastForward className="w-[17px] h-[17px] fill-current" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'ko' ? '플레이어 닫기' : 'Close player'}
                className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
