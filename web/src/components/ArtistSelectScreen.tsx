'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  Check,
  Search,
  X,
  Music,
  RotateCcw,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { GenreTag, AppLanguage, Song, getSizedCoverUrl } from '@/types/song';
import {
  ArtistNode,
  INITIAL_SEED_ARTISTS,
  buildArtistCatalog,
  getExpandedArtistSets,
} from '@/lib/artistClusters';
import { playPopSound, playSuccessFanfare } from '@/lib/soundEffects';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface ArtistSelectScreenProps {
  allSongs: Song[];
  targetBpm: number;
  selectedCategories: GenreTag[];
  preferredArtists: string[];
  onToggleArtist: (artistName: string) => void;
  onClearArtists: () => void;
  mode: 'onboarding' | 'edit';
  onDone: () => void;
  onSkip: () => void;
  onBack: () => void;
  isDark: boolean;
  lang: AppLanguage;
}

type FilterTab = 'recommended' | GenreTag | 'all';

export const ArtistSelectScreen: React.FC<ArtistSelectScreenProps> = ({
  allSongs,
  targetBpm,
  selectedCategories,
  preferredArtists,
  onToggleArtist,
  onClearArtists,
  mode,
  onDone,
  onSkip,
  onBack,
  lang,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('recommended');
  const [gridArtistNames, setGridArtistNames] = useState<string[]>([]);
  const [spawnedByMap, setSpawnedByMap] = useState<Record<string, string>>({});
  const [visibleCount, setVisibleCount] = useState(24);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const lastTabKeyRef = useRef<string>('');

  const catalog = useMemo(
    () => buildArtistCatalog(allSongs, targetBpm),
    [allSongs, targetBpm]
  );

  const { selectedSet } = useMemo(
    () => getExpandedArtistSets(preferredArtists),
    [preferredArtists]
  );

  useEffect(() => {
    if (catalog.size === 0) return;

    const tabKey = `${activeTab}::${selectedCategories.join(',')}`;
    const isTabChange = lastTabKeyRef.current !== tabKey;

    if (!isTabChange && gridArtistNames.length > 0) {
      return;
    }
    lastTabKeyRef.current = tabKey;

    const allNodes = Array.from(catalog.values());
    const targetGenres: GenreTag[] =
      activeTab === 'recommended'
        ? selectedCategories.length > 0
          ? selectedCategories
          : ['band', 'kpop', 'rock', 'hiphop', 'edm', 'pop', 'jpop']
        : activeTab === 'all'
        ? ['band', 'kpop', 'rock', 'hiphop', 'edm', 'pop', 'jpop']
        : [activeTab];

    const initialNames: string[] = [];
    const seen = new Set<string>();

    for (const g of targetGenres) {
      for (const sName of INITIAL_SEED_ARTISTS[g] || []) {
        if (catalog.has(sName) && !seen.has(sName)) {
          seen.add(sName);
          initialNames.push(sName);
        }
      }
    }

    const topGenreArtists = allNodes
      .filter((n) => targetGenres.includes(n.genre))
      .sort((a, b) => b.bpm130_180Count - a.bpm130_180Count || b.trackCount - a.trackCount);

    for (const node of topGenreArtists) {
      if (initialNames.length >= 36) break;
      if (!seen.has(node.name)) {
        seen.add(node.name);
        initialNames.push(node.name);
      }
    }

    setGridArtistNames(initialNames);
    setSpawnedByMap({});
  }, [catalog, activeTab, selectedCategories, gridArtistNames.length]);

  const handleBubbleTap = (artistName: string) => {
    const isAlreadySelected = selectedSet.has(artistName);
    playPopSound(!isAlreadySelected);

    if (!isAlreadySelected && !searchQuery.trim()) {
      const node = catalog.get(artistName);
      if (node && node.related.length > 0) {
        setGridArtistNames((prev) => {
          const idx = prev.indexOf(artistName);
          if (idx === -1) return prev;

          const existingSet = new Set(prev);
          const toInsert: string[] = [];

          for (const relName of node.related) {
            if (toInsert.length >= 3) break;
            const relNode = catalog.get(relName);
            if (!relNode) continue;
            if (existingSet.has(relName)) continue;
            if (
              activeTab !== 'recommended' &&
              activeTab !== 'all' &&
              relNode.genre !== activeTab
            ) {
              continue;
            }
            toInsert.push(relName);
            existingSet.add(relName);
          }

          if (toInsert.length === 0) return prev;

          setSpawnedByMap((oldMap) => {
            const nextMap = { ...oldMap };
            for (const item of toInsert) {
              nextMap[item] = artistName;
            }
            return nextMap;
          });

          const nextGrid = [...prev];
          nextGrid.splice(idx + 1, 0, ...toInsert);
          return nextGrid;
        });
      }
    }

    onToggleArtist(artistName);
  };

  const displayedArtistNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) {
      return Array.from(catalog.values())
        .filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.nameKo.toLowerCase().includes(q) ||
            n.nameEn.toLowerCase().includes(q)
        )
        .sort((a, b) => b.trackCount - a.trackCount)
        .slice(0, 60);
    }

    const list: ArtistNode[] = [];
    for (const name of gridArtistNames) {
      const node = catalog.get(name);
      if (node) list.push(node);
    }
    return list;
  }, [catalog, searchQuery, gridArtistNames]);

  useEffect(() => {
    setVisibleCount(24);
  }, [activeTab, searchQuery]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || visibleCount >= displayedArtistNodes.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(displayedArtistNodes.length, prev + 24));
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, displayedArtistNodes.length]);

  const visibleArtistNodes = useMemo(
    () => displayedArtistNodes.slice(0, visibleCount),
    [displayedArtistNodes, visibleCount]
  );

  const topCarouselArtists = useMemo(() => {
    const list: ArtistNode[] = [];
    const seen = new Set<string>();

    for (const name of preferredArtists) {
      const node = catalog.get(name);
      if (node && !seen.has(node.name)) {
        seen.add(node.name);
        list.push(node);
      }
    }

    for (const node of displayedArtistNodes) {
      if (list.length >= 8) break;
      if (!seen.has(node.name)) {
        seen.add(node.name);
        list.push(node);
      }
    }

    if (list.length < 6) {
      const all = Array.from(catalog.values()).sort(
        (a, b) => (b.bpm130_180Count || b.trackCount) - (a.bpm130_180Count || a.trackCount)
      );
      for (const node of all) {
        if (list.length >= 6) break;
        if (!seen.has(node.name)) {
          seen.add(node.name);
          list.push(node);
        }
      }
    }

    return list;
  }, [catalog, preferredArtists, displayedArtistNodes]);

  const handleConfirm = () => {
    if (mode === 'onboarding' && preferredArtists.length === 0) {
      onSkip();
      return;
    }

    playSuccessFanfare();

    try {
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.8 },
        colors: ['#C4FF00', '#00E5FF', '#A855F7', '#FFFFFF'],
        ticks: 180,
      });
    } catch {
      // ignore
    }

    setTimeout(() => {
      onDone();
    }, 200);
  };

  return (
    <div className="flex flex-col gap-5 select-none relative overflow-x-clip pb-6">
      {/* Apple HIG Sticky Translucent Navigation Bar */}
      <header className="sticky top-0 z-30 px-5 pt-3 pb-3 bg-background/82 backdrop-blur-2xl border-b border-black/[0.05] dark:border-white/[0.08]">
        <div className="flex items-center justify-between">
          <div>
            {mode === 'edit' ? (
              <Button
                type="button"
                variant="glass"
                size="icon"
                onClick={onBack}
                aria-label={lang === 'ko' ? '이전' : 'Back'}
              >
                <ChevronLeft className="w-5 h-5 -ml-0.5" />
              </Button>
            ) : (
              <span className="text-[12px] font-semibold tracking-[0.04em] uppercase text-muted-foreground">
                PULSE
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {preferredArtists.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  playPopSound(false);
                  onClearArtists();
                }}
                className="px-2.5 text-muted-foreground hover:text-rose-500"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'ko' ? '초기화' : 'Clear'}</span>
              </Button>
            )}

            <Button
              type="button"
              variant={preferredArtists.length > 0 ? 'brand' : 'secondary'}
              size="sm"
              onClick={handleConfirm}
              className="px-4"
            >
              {preferredArtists.length > 0 ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                  <span>{lang === 'ko' ? '완료' : 'Done'}</span>
                </>
              ) : mode === 'onboarding' ? (
                <span>{lang === 'ko' ? '건너뛰기' : 'Skip'}</span>
              ) : (
                <span>{lang === 'ko' ? '완료' : 'Done'}</span>
              )}
            </Button>
          </div>
        </div>

        {/* Large Title Row */}
        <div className="flex items-end justify-between mt-3">
          <div>
            <p className="text-[12px] font-semibold text-muted-foreground mb-1">
              {lang === 'ko' ? '취향 프로필 · 아티스트' : 'Taste Profile · Artists'}
            </p>
            <h1 className="text-[34px] font-bold tracking-[-0.025em] text-foreground leading-none font-display">
              {lang === 'ko' ? '아티스트' : 'Artists'}
            </h1>
          </div>

          {preferredArtists.length > 0 && (
            <Badge variant="brandSoft" size="md" className="mb-0.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{preferredArtists.length}</span>
            </Badge>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 px-5 space-y-6">
        {/* Apple Music Replay Top Artists Portrait Carousel */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-foreground flex items-center gap-1 font-display">
              <span>{lang === 'ko' ? '추천 아티스트' : 'Top Artists'}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground/70" />
            </h2>
            <span className="text-[12px] font-medium text-muted-foreground">
              {lang === 'ko' ? '탭하여 선택' : 'Tap to select'}
            </span>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 scrollbar-none -mx-5 px-5 pb-1">
            {topCarouselArtists.map((node, index) => {
              const isSelected = selectedSet.has(node.name);
              const displayName = lang === 'ko' ? node.nameKo : node.nameEn;
              const trackCount = node.bpm130_180Count || node.trackCount;

              return (
                <button
                  key={node.name}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleBubbleTap(node.name)}
                  className={`w-[134px] h-[178px] rounded-[20px] overflow-hidden relative shrink-0 snap-start text-left cursor-pointer group shadow-[0_6px_20px_rgba(0,0,0,0.12)] border transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                    isSelected
                      ? 'border-[#4D7C0F] dark:border-[#C4FF00] ring-2 ring-[#4D7C0F]/35 dark:ring-[#C4FF00]/45'
                      : 'border-black/[0.06] dark:border-white/[0.1]'
                  }`}
                >
                  {node.coverUrl ? (
                    <Image
                      src={getSizedCoverUrl(node.coverUrl, 300)}
                      alt={displayName}
                      fill
                      unoptimized
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-zinc-600">
                      <Music className="w-8 h-8" />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/10" />

                  <span className="absolute top-2.5 left-3 text-[26px] font-bold leading-none text-white/95 drop-shadow font-display tabular-nums select-none">
                    {index + 1}
                  </span>

                  {isSelected && (
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#C4FF00] text-black flex items-center justify-center shadow-sm">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}

                  <div className="absolute bottom-3 inset-x-2.5 flex flex-col">
                    <span className="text-[13.5px] font-bold text-white truncate leading-tight font-display">
                      {displayName}
                    </span>
                    <span className="text-[11px] font-medium text-white/75 mt-0.5 tabular-nums truncate">
                      {trackCount} tracks
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Explore All Artists — Apple iOS UISearchBar + Pill Filters + Circular Grid */}
        <section className="space-y-3.5">
          <h3 className="text-[20px] font-bold tracking-[-0.02em] text-foreground font-display">
            {lang === 'ko' ? '전체 아티스트' : 'All Artists'}
          </h3>

          {/* Authentic iOS Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={lang === 'ko' ? '아티스트 검색' : 'Search artists'}
              placeholder={lang === 'ko' ? '아티스트 검색' : 'Search artists'}
              className="w-full h-10 pl-10 pr-10 rounded-[12px] bg-black/[0.06] dark:bg-white/[0.1] text-[14px] font-normal text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-shadow"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'ko' ? '검색어 지우기' : 'Clear search'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Genre Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-5 px-5">
            {(
              [
                { id: 'recommended', ko: '추천', en: 'For You' },
                { id: 'band', ko: '밴드', en: 'Band' },
                { id: 'kpop', ko: '케이팝', en: 'K-Pop' },
                { id: 'rock', ko: '락', en: 'Rock' },
                { id: 'hiphop', ko: '힙합', en: 'Hip-Hop' },
                { id: 'edm', ko: '이디엠', en: 'EDM' },
                { id: 'pop', ko: '팝', en: 'Pop' },
                { id: 'jpop', ko: '제이팝', en: 'J-Pop' },
                { id: 'all', ko: '전체', en: 'All' },
              ] as { id: FilterTab; ko: string; en: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant={active ? 'pillActive' : 'pill'}
                  size="pill"
                  aria-pressed={active}
                  onClick={() => {
                    playPopSound();
                    setActiveTab(tab.id);
                  }}
                >
                  {lang === 'ko' ? tab.ko : tab.en}
                </Button>
              );
            })}
          </div>

          {/* 3-Column Apple Music Circular Artist Bubbles */}
          <motion.div layout className="grid grid-cols-3 gap-x-3.5 gap-y-5 pt-1">
            <AnimatePresence mode="popLayout">
              {visibleArtistNodes.map((node) => {
                const isSelected = selectedSet.has(node.name);
                const spawnedParent = spawnedByMap[node.name];
                const displayName = lang === 'ko' ? node.nameKo : node.nameEn;

                return (
                  <motion.button
                    key={node.name}
                    type="button"
                    aria-pressed={isSelected}
                    layout
                    initial={
                      spawnedParent
                        ? { opacity: 0, scale: 0.35, y: 8 }
                        : { opacity: 0, scale: 0.92 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 28,
                    }}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => handleBubbleTap(node.name)}
                    className="flex flex-col items-center text-center cursor-pointer group rounded-2xl p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <div className="relative w-[84px] h-[84px]">
                      <div
                        className={`relative w-full h-full rounded-full overflow-hidden transition-all duration-150 bg-secondary ${
                          isSelected
                            ? 'ring-[3px] ring-[#4D7C0F] dark:ring-[#C4FF00] shadow-md'
                            : spawnedParent
                            ? 'ring-2 ring-muted-foreground/40 shadow-sm'
                            : 'ring-1 ring-black/[0.06] dark:ring-white/[0.1] shadow-sm'
                        }`}
                      >
                        {node.coverUrl ? (
                          <Image
                            src={getSizedCoverUrl(node.coverUrl, 200)}
                            alt={displayName}
                            fill
                            unoptimized
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <Music className="w-6 h-6" />
                          </div>
                        )}

                        {isSelected && (
                          <div className="absolute inset-0 bg-black/25 transition-opacity" />
                        )}
                      </div>

                      <AnimatePresence>
                        {isSelected && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                            className="absolute top-0 right-0 w-6 h-6 rounded-full bg-[#C4FF00] text-black flex items-center justify-center shadow-sm border-2 border-background"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <span
                      className={`mt-2 text-[12.5px] font-semibold leading-tight line-clamp-1 w-full transition-colors ${
                        isSelected
                          ? 'text-[#3F6212] dark:text-[#C4FF00]'
                          : 'text-foreground'
                      }`}
                    >
                      {displayName}
                    </span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </motion.div>

          {visibleCount < displayedArtistNodes.length && (
            <div ref={loadMoreRef} className="h-4 w-full" aria-hidden="true" />
          )}
        </section>
      </main>
    </div>
  );
};
