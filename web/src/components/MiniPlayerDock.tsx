'use client';

import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Music,
  FastForward,
  X,
} from 'lucide-react';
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

  // Smooth 60fps progress bar animation using requestAnimationFrame & GPU scaleX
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
      <div key="mini-player-dock" className="fixed bottom-[76px] inset-x-0 z-40 flex justify-center pointer-events-none px-4">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 380 }}
          className="pointer-events-auto w-full max-w-[390px] h-[52px] px-3 rounded-full bg-white/90 dark:bg-zinc-900/90 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_6px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.5)] flex items-center justify-between gap-2.5 relative overflow-hidden"
        >
          {/* Bottom edge 60fps GPU-accelerated progress bar synchronized with songZoneColor */}
          <div className="absolute bottom-0 inset-x-4 h-[2.5px] bg-black/[0.06] dark:bg-white/[0.12] overflow-hidden rounded-full">
            <div
              ref={progressBarRef}
              className="w-full h-full origin-left rounded-full will-change-transform"
              style={{ transform: 'scaleX(0)', backgroundColor: songZoneColor }}
            />
          </div>

          {/* Left: Thumbnail (Crisp and clean, with BPM zone border glow when playing) */}
          <button
            type="button"
            onClick={onOpenPlaylist}
            aria-label={`${title} - ${artist}`}
            style={isPlaying ? { borderColor: `${songZoneColor}80`, borderWidth: '1.5px' } : undefined}
            className="w-9 h-9 rounded-xl overflow-hidden shrink-0 bg-muted border border-transparent flex items-center justify-center relative shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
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

          {/* Center: Apple Music 2-line Typography */}
          <button
            type="button"
            onClick={onOpenPlaylist}
            className="flex-1 min-w-0 text-left flex flex-col justify-center cursor-pointer select-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="text-[10px] font-semibold text-muted-foreground truncate flex items-center gap-1">
              <span>PULSE</span>
              <span className="opacity-60">→</span>
              <span
                className={`font-bold tabular-nums ${isLime ? 'text-[#4D7C0F] dark:text-[#C4FF00]' : ''}`}
                style={!isLime ? { color: songZoneColor } : undefined}
              >
                {songBpm} BPM
              </span>
            </div>
            <div className="text-[13px] font-bold text-foreground truncate leading-tight mt-0.5">
              {title} · {artist}
            </div>
          </button>

          {/* Right: Apple Music Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? (lang === 'ko' ? '일시 정지' : 'Pause') : (lang === 'ko' ? '재생' : 'Play')}
              style={
                isPlaying
                  ? {
                      backgroundColor: songZoneColor,
                      color: isLime ? '#000000' : '#FFFFFF',
                    }
                  : undefined
              }
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isPlaying
                  ? 'shadow-sm'
                  : 'text-foreground hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            {onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label={lang === 'ko' ? '다음 곡' : 'Next track'}
                className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FastForward className="w-4 h-4 fill-current" />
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
