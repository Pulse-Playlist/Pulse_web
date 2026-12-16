'use client';

import React, { useState } from 'react';
import {
  ChevronLeft,
  Check,
  ArrowRight,
  Layers,
  Sparkles,
  Flame,
  Zap,
  Music2,
  Guitar,
  Radio,
  Disc3,
  LucideIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { GenreTag, AppLanguage } from '@/types/song';
import { getBpmZoneColor, getReadableZoneColor } from '@/lib/playlistGenerator';
import { playPopSound, playSuccessFanfare, playDialTick } from '@/lib/soundEffects';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

interface CategoryScreenProps {
  selectedCategories: GenreTag[];
  onToggleCategory: (cat: GenreTag) => void;
  onNext: () => void;
  onBack: () => void;
  isDark: boolean;
  showToast: (text: string, type?: 'info' | 'warning' | 'error') => void;
  lang?: AppLanguage;
  targetBpm?: number;
}

interface CategoryItem {
  id: GenreTag;
  name: Record<AppLanguage, string>;
  sub: string;
  icon: LucideIcon;
  color: string;
  lightText: string;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: 'hiphop',
    name: { ko: '힙합', en: 'Hip-Hop' },
    sub: 'HIP-HOP',
    icon: Flame,
    color: '#84CC16',
    lightText: '#4D7C0F',
  },
  {
    id: 'rock',
    name: { ko: '락', en: 'Rock' },
    sub: 'ROCK',
    icon: Zap,
    color: '#FF4B4B',
    lightText: '#DC2626',
  },
  {
    id: 'kpop',
    name: { ko: '케이팝', en: 'K-Pop' },
    sub: 'K-POP',
    icon: Sparkles,
    color: '#3B82F6',
    lightText: '#2563EB',
  },
  {
    id: 'band',
    name: { ko: '밴드', en: 'Band' },
    sub: 'BAND',
    icon: Guitar,
    color: '#A855F7',
    lightText: '#7E22CE',
  },
  {
    id: 'edm',
    name: { ko: '이디엠', en: 'EDM' },
    sub: 'EDM',
    icon: Radio,
    color: '#06B6D4',
    lightText: '#0E7490',
  },
  {
    id: 'pop',
    name: { ko: '팝', en: 'Pop' },
    sub: 'POP',
    icon: Music2,
    color: '#F59E0B',
    lightText: '#B45309',
  },
  {
    id: 'jpop',
    name: { ko: '제이팝', en: 'J-Pop' },
    sub: 'J-POP',
    icon: Disc3,
    color: '#EC4899',
    lightText: '#BE185D',
  },
];

export const CategoryScreen: React.FC<CategoryScreenProps> = ({
  selectedCategories,
  onToggleCategory,
  onNext,
  onBack,
  isDark,
  showToast,
  lang = 'ko',
  targetBpm = 160,
}) => {
  const [shakingId, setShakingId] = useState<GenreTag | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const zoneColor = getBpmZoneColor(targetBpm);
  const readableZoneColor = getReadableZoneColor(targetBpm, isDark);
  const isLime = targetBpm <= 130;

  const handleCardClick = (catId: GenreTag) => {
    const isSelected = selectedCategories.includes(catId);
    if (!isSelected && selectedCategories.length >= 3) {
      showToast(
        lang === 'ko' ? '최대 3개까지 선택할 수 있어요' : 'You can select up to 3 genres',
        'warning'
      );
      playDialTick(220);
      setShakingId(catId);
      setTimeout(() => setShakingId(null), 450);
      return;
    }

    playPopSound(!isSelected);
    onToggleCategory(catId);
  };

  const count = selectedCategories.length;
  const songsPerGenre = count > 0 ? Math.floor(30 / count) : 0;

  const handleCreatePlaylist = () => {
    if (count === 0) {
      showToast(
        lang === 'ko' ? '장르를 1개 이상 선택해 주세요' : 'Please select at least 1 genre',
        'warning'
      );
      return;
    }

    setIsGenerating(true);
    playSuccessFanfare();

    try {
      confetti({
        particleCount: 75,
        spread: 65,
        origin: { y: 0.8 },
        colors: ['#C4FF00', '#3B82F6', '#FF4B4B', '#FFFFFF'],
        ticks: 200,
        gravity: 1.1,
        scalar: 1.05,
      });
    } catch {
      // ignore
    }

    setTimeout(() => {
      onNext();
      setIsGenerating(false);
    }, 220);
  };

  return (
    <div className="flex flex-col gap-5 px-5 pt-3 pb-6 select-none relative overflow-x-clip">
      {/* Clean Apple HIG Navigation Bar */}
      <header className="space-y-4">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={onBack}
            aria-label={lang === 'ko' ? '이전' : 'Back'}
          >
            <ChevronLeft className="w-5 h-5 -ml-0.5" />
          </Button>

          <Badge
            size="md"
            style={
              count > 0
                ? {
                    backgroundColor: zoneColor,
                    color: isLime ? '#000000' : '#FFFFFF',
                  }
                : undefined
            }
            className="px-3.5 py-1.5 font-semibold shadow-sm transition-all duration-300"
          >
            {lang === 'ko' ? `${count} / 3 선택됨` : `${count} / 3 selected`}
          </Badge>
        </div>

        <div>
          <p className="text-[12px] font-semibold text-muted-foreground mb-1">
            {lang === 'ko' ? `2단계 · ${targetBpm} BPM 장르 선택` : `Step 2 · Genres for ${targetBpm} BPM`}
          </p>
          <h1 className="text-[34px] font-bold tracking-[-0.025em] text-foreground leading-none font-display">
            {lang === 'ko' ? '장르 선택' : 'Genres'}
          </h1>
          <p className="text-[13px] font-normal text-muted-foreground mt-2">
            {lang === 'ko'
              ? '달릴 때 에너지를 채워줄 장르를 최대 3개 골라보세요.'
              : 'Choose up to 3 genres that match your running vibe.'}
          </p>
        </div>
      </header>

      {/* Apple Music Browse Genre Grid */}
      <main className="flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-3">
          {CATEGORIES.map((cat, idx) => {
            const isSelected = selectedCategories.includes(cat.id);
            const isShaking = shakingId === cat.id;
            const isLastOdd = idx === CATEGORIES.length - 1 && CATEGORIES.length % 2 === 1;
            const Icon = cat.icon;
            const tint = isDark ? cat.color : cat.lightText;

            return (
              <motion.button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                animate={
                  isShaking
                    ? { x: [-6, 6, -4, 4, -2, 2, 0] }
                    : { scale: 1 }
                }
                transition={{ duration: 0.3 }}
                onClick={() => handleCardClick(cat.id)}
                style={
                  isSelected
                    ? {
                        borderColor: tint,
                        background: isDark
                          ? `linear-gradient(135deg, ${cat.color}22 0%, hsl(var(--card)) 75%)`
                          : `linear-gradient(135deg, ${cat.color}18 0%, #FFFFFF 80%)`,
                      }
                    : undefined
                }
                className={`relative h-[86px] p-4 rounded-[20px] flex items-center justify-between text-left cursor-pointer select-none transition-all duration-150 bg-card border shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_20px_rgba(0,0,0,0.035)] dark:shadow-none active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                  isLastOdd ? 'col-span-2' : ''
                } ${
                  isSelected
                    ? 'border-[1.5px]'
                    : 'border-black/[0.04] dark:border-white/[0.08] hover:border-foreground/15'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 transition-transform"
                    style={{
                      backgroundColor: `${cat.color}${isDark ? '24' : '1C'}`,
                      color: tint,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[16px] font-bold tracking-[-0.015em] text-foreground leading-tight font-display truncate">
                      {cat.name[lang]}
                    </span>
                    <span className="text-[10.5px] font-medium text-muted-foreground tracking-[0.04em] uppercase block mt-0.5">
                      {cat.sub}
                    </span>
                  </div>
                </div>

                <div
                  className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-all duration-150 shrink-0 ${
                    isSelected
                      ? 'text-white shadow-sm'
                      : 'border-[1.5px] border-muted-foreground/30 bg-transparent'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: cat.color,
                          color: cat.id === 'hiphop' ? '#000000' : '#FFFFFF',
                        }
                      : undefined
                  }
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Dynamic Track Distribution Summary */}
        <AnimatePresence>
          {count > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="px-4 py-3 rounded-[18px] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers
                    className="w-4 h-4 shrink-0"
                    style={{ color: readableZoneColor }}
                  />
                  <span className="text-[13px] font-medium text-muted-foreground truncate">
                    {lang === 'ko' ? '장르별 수록 비율' : 'Tracks per genre'}
                  </span>
                </div>
                <span className="text-[13px] font-semibold tabular-nums text-foreground shrink-0">
                  {lang === 'ko'
                    ? `약 ${songsPerGenre}곡씩 · 총 30곡`
                    : `~${songsPerGenre} each · 30 total`}
                </span>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom CTA Capsule Button */}
      <footer className="pt-1">
        <Button
          type="button"
          size="lg"
          variant={count > 0 ? 'default' : 'secondary'}
          disabled={count === 0 || isGenerating}
          onClick={handleCreatePlaylist}
          style={
            count > 0
              ? {
                  backgroundColor: zoneColor,
                  color: isLime ? '#000000' : '#FFFFFF',
                }
              : undefined
          }
          className="w-full font-bold shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
        >
          {isGenerating ? (
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>{lang === 'ko' ? '30곡 맞춤 믹스 생성 중...' : 'Creating 30-Track Mix...'}</span>
            </div>
          ) : (
            <>
              <Sparkles className="w-[18px] h-[18px]" />
              <span>{lang === 'ko' ? '30곡 플레이리스트 만들기' : 'Create 30-Track Playlist'}</span>
              <ArrowRight className="w-[18px] h-[18px] stroke-[2.25]" />
            </>
          )}
        </Button>
      </footer>
    </div>
  );
};
