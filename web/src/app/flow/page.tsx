'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Moon,
  RotateCcw,
  Smartphone,
  Sun,
} from 'lucide-react';
import { HomeScreen } from '@/components/HomeScreen';
import { BpmScreen } from '@/components/BpmScreen';
import { TapTempoScreen } from '@/components/TapTempoScreen';
import { CategoryScreen } from '@/components/CategoryScreen';
import { ArtistSelectScreen } from '@/components/ArtistSelectScreen';
import { PlaylistScreen } from '@/components/PlaylistScreen';
import { Toast, ToastMessage } from '@/components/Toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { generatePlaylist, getRecommendedSongs } from '@/lib/playlistGenerator';
import { AppLanguage, GenreTag, SavedPlaylist, Song, getSongKey } from '@/types/song';

type FlowStep = 'home' | 'bpm' | 'tap' | 'category' | 'artists' | 'playlist';
type ViewMode = 'walkthrough' | 'storyboard';

interface FlowNode {
  id: FlowStep;
  order: string;
  labelKo: string;
  labelEn: string;
  route: string;
  descKo: string;
  descEn: string;
}

const FLOW_NODES: FlowNode[] = [
  { id: 'home', order: '1', labelKo: '홈', labelEn: 'Home', route: '/', descKo: '진입 · 인기 트랙 · 커뮤니티 플리', descEn: 'Entry · Hits · Community Mixes' },
  { id: 'bpm', order: '2', labelKo: '케이던스', labelEn: 'Cadence', route: '/bpm', descKo: '목표 BPM 다이얼 & 메트로놈', descEn: 'Target BPM dial & metronome' },
  { id: 'tap', order: '2b', labelKo: '탭 템포', labelEn: 'Tap Tempo', route: '/tap', descKo: '발걸음 박자 직접 측정', descEn: 'Tap-to-measure stride BPM' },
  { id: 'category', order: '3', labelKo: '장르 선택', labelEn: 'Genres', route: '/category', descKo: '최대 3개 장르 선택', descEn: 'Select up to 3 genres' },
  { id: 'artists', order: '★', labelKo: '아티스트', labelEn: 'Artists', route: '/artists', descKo: '최애 아티스트 취향 프로필', descEn: 'Artist taste profile' },
  { id: 'playlist', order: '4', labelKo: '플레이리스트', labelEn: 'Playlist', route: '/playlist', descKo: '30곡 맞춤 믹스 · 내보내기', descEn: 'Generated mix & export' },
];

function makeMockSong(
  key: string,
  title: string,
  artist: string,
  genre: GenreTag,
  bpm: number,
  pop = 90
): Song {
  return {
    normalized_key: key,
    title,
    artist,
    album: 'PULSE Flow Preview',
    cover_url: null,
    duration_sec: 204,
    genre_tag: genre,
    raw_bpm: bpm,
    running_bpm: bpm,
    cadence_mode: 'native',
    deezer_bpm: bpm,
    beat_clarity: 0.92,
    beat_salience: 0.9,
    timing_stability: 0.95,
    energy_rms: 0.22,
    running_score: pop,
    popularity_score: pop,
    preview_url: null,
  };
}

// Offline-safe sample catalog covering all 3 BPM zones (120 / 155 / 175) and 7 genres
const MOCK_SONGS: Song[] = [
  makeMockSong('m-1', '예뻤어', 'DAY6', 'band', 120, 95),
  makeMockSong('m-2', 'Ditto', 'NewJeans', 'kpop', 122, 96),
  makeMockSong('m-3', 'Blinding Lights (Warmup)', 'The Weeknd', 'pop', 120, 92),
  makeMockSong('m-4', 'One More Time', 'Daft Punk', 'edm', 121, 91),
  makeMockSong('m-5', 'TOMBOY', '혁오', 'rock', 119, 88),
  makeMockSong('m-6', '시차 (We Are)', '우원재', 'hiphop', 120, 89),
  makeMockSong('m-7', 'Pretender', 'Official HIGE DANdism', 'jpop', 120, 93),

  makeMockSong('m-8', '한 페이지가 될 수 있게', 'DAY6', 'band', 155, 98),
  makeMockSong('m-9', '고민중독', 'QWER', 'band', 156, 95),
  makeMockSong('m-10', 'Supernova', 'aespa', 'kpop', 155, 97),
  makeMockSong('m-11', 'Hype Boy', 'NewJeans', 'kpop', 154, 96),
  makeMockSong('m-12', 'Mr. Brightside', 'The Killers', 'rock', 155, 94),
  makeMockSong('m-13', 'SICKO MODE', 'Travis Scott', 'hiphop', 155, 93),
  makeMockSong('m-14', 'Titanium', 'David Guetta', 'edm', 156, 90),
  makeMockSong('m-15', 'Levitating', 'Dua Lipa', 'pop', 155, 92),
  makeMockSong('m-16', '밤을 달리다', 'YOASOBI', 'jpop', 156, 95),

  makeMockSong('m-17', 'Welcome to the Show', 'DAY6', 'band', 175, 96),
  makeMockSong('m-18', '내 이름 맑음', 'QWER', 'band', 174, 94),
  makeMockSong('m-19', 'I AM', 'IVE', 'kpop', 175, 95),
  makeMockSong('m-20', 'Smells Like Teen Spirit', 'Nirvana', 'rock', 176, 93),
  makeMockSong('m-21', 'HUMBLE.', 'Kendrick Lamar', 'hiphop', 175, 92),
  makeMockSong('m-22', 'Levels (Sprint)', 'Avicii', 'edm', 175, 91),
  makeMockSong('m-23', 'Shake It Off', 'Taylor Swift', 'pop', 174, 90),
  makeMockSong('m-24', 'Idol', 'YOASOBI', 'jpop', 176, 97),
];

const INITIAL_COMMUNITY_PLAYLISTS: SavedPlaylist[] = [
  {
    id: 'mock-pl-1',
    name: '한강 155 BPM 지속주 믹스',
    author: 'PULSE 러너',
    bpm: 155,
    categories: ['band', 'kpop'],
    songs: MOCK_SONGS.filter((s) => Math.abs(s.raw_bpm - 155) <= 2),
    likes: 42,
    createdAt: '2026-12-20T09:00:00Z',
  },
  {
    id: 'mock-pl-2',
    name: '175 BPM 인터벌 스프린트',
    author: 'PaceMaker',
    bpm: 175,
    categories: ['band', 'jpop', 'kpop'],
    songs: MOCK_SONGS.filter((s) => Math.abs(s.raw_bpm - 175) <= 2),
    likes: 31,
    createdAt: '2026-12-20T08:00:00Z',
  },
  {
    id: 'mock-pl-3',
    name: '120 BPM 가벼운 리커버리 조깅',
    author: 'MorningRun',
    bpm: 120,
    categories: ['pop', 'band'],
    songs: MOCK_SONGS.filter((s) => Math.abs(s.raw_bpm - 120) <= 2),
    likes: 19,
    createdAt: '2026-12-20T07:00:00Z',
  },
];

export default function FlowInspectorPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('walkthrough');
  const [activeStep, setActiveStep] = useState<FlowStep>('home');
  const [history, setHistory] = useState<FlowStep[]>(['home']);
  const [isDark, setIsDark] = useState(true);
  const [lang, setLang] = useState<AppLanguage>('ko');
  const [targetBpm, setTargetBpm] = useState(155);
  const [selectedCategories, setSelectedCategories] = useState<GenreTag[]>(['band', 'kpop']);
  const [preferredArtists, setPreferredArtists] = useState<string[]>(['DAY6']);
  const [communityPlaylists, setCommunityPlaylists] = useState<SavedPlaylist[]>(
    INITIAL_COMMUNITY_PLAYLISTS
  );
  const [customTitle, setCustomTitle] = useState<string | undefined>(undefined);
  const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());
  const [addedSongs, setAddedSongs] = useState<Song[]>([]);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [playingSong, setPlayingSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const showToast = useCallback((text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const mapped = type === 'error' ? 'warning' : type;
    setToast({ id: `${Date.now()}-${Math.random()}`, text, type: mapped });
  }, []);

  const goTo = useCallback((step: FlowStep) => {
    setActiveStep(step);
    setHistory((prev) => [...prev.slice(-7), step]);
  }, []);

  const basePlaylist = useMemo(() => {
    void shuffleSeed;
    const generated = generatePlaylist(
      MOCK_SONGS,
      targetBpm,
      selectedCategories.length > 0 ? selectedCategories : ['band', 'kpop'],
      preferredArtists
    );
    const merged = [...generated, ...addedSongs].filter((s) => !removedKeys.has(getSongKey(s)));
    const seen = new Set<string>();
    return merged.filter((s) => {
      const k = getSongKey(s);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [targetBpm, selectedCategories, preferredArtists, addedSongs, removedKeys, shuffleSeed]);

  const recommendedSongs = useMemo(() => {
    return getRecommendedSongs(
      MOCK_SONGS,
      targetBpm,
      selectedCategories.length > 0 ? selectedCategories : ['band', 'kpop'],
      basePlaylist,
      6,
      preferredArtists
    );
  }, [targetBpm, selectedCategories, basePlaylist, preferredArtists]);

  const handleToggleCategory = (cat: GenreTag) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : prev.length < 3 ? [...prev, cat] : prev
    );
  };

  const handleToggleArtist = (name: string) => {
    setPreferredArtists((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const handleTogglePreview = (song: Song) => {
    const same = playingSong && getSongKey(playingSong) === getSongKey(song);
    if (same) {
      setIsPlaying((p) => !p);
    } else {
      setPlayingSong(song);
      setIsPlaying(true);
      showToast(
        lang === 'ko' ? `[테스트 재생] ${song.title}` : `[Preview] ${song.title}`,
        'info'
      );
    }
  };

  const handleReset = () => {
    setActiveStep('home');
    setHistory(['home']);
    setTargetBpm(155);
    setSelectedCategories(['band', 'kpop']);
    setPreferredArtists(['DAY6']);
    setRemovedKeys(new Set());
    setAddedSongs([]);
    setCustomTitle(undefined);
    setPlayingSong(null);
    setIsPlaying(false);
    showToast(lang === 'ko' ? '테스트 플로우 상태를 초기화했어요' : 'Flow state reset', 'info');
  };

  const currentNodeIndex = FLOW_NODES.findIndex((n) => n.id === activeStep);

  const renderScreen = (step: FlowStep) => {
    switch (step) {
      case 'home':
        return (
          <HomeScreen
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            lang={lang}
            onToggleLang={() => setLang((l) => (l === 'ko' ? 'en' : 'ko'))}
            onStart={() => goTo('bpm')}
            onOpenArtistSelect={() => goTo('artists')}
            preferredArtistsCount={preferredArtists.length}
            onSelectPlaylist={(pl) => {
              setTargetBpm(pl.bpm);
              setSelectedCategories(pl.categories);
              setCustomTitle(pl.name);
              goTo('playlist');
            }}
            communityPlaylists={communityPlaylists}
            onLikePlaylist={(id) => {
              setCommunityPlaylists((prev) =>
                prev.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p))
              );
            }}
            totalSongsCount={22019}
            allSongs={MOCK_SONGS}
            preferredArtists={preferredArtists}
            currentPlayingSong={playingSong}
            isPlayingAudio={isPlaying}
            onSelectSongPreview={handleTogglePreview}
          />
        );
      case 'bpm':
        return (
          <BpmScreen
            bpm={targetBpm}
            onChangeBpm={setTargetBpm}
            onOpenTapTempo={() => goTo('tap')}
            onNext={() => goTo('category')}
            onBack={() => goTo('home')}
            isDark={isDark}
            lang={lang}
          />
        );
      case 'tap':
        return (
          <TapTempoScreen
            initialBpm={targetBpm}
            onConfirmBpm={(measured) => {
              setTargetBpm(measured);
              showToast(
                lang === 'ko' ? `${measured} BPM 적용됨` : `Applied ${measured} BPM`,
                'success'
              );
              goTo('category');
            }}
            onBack={() => goTo('bpm')}
            isDark={isDark}
            lang={lang}
          />
        );
      case 'category':
        return (
          <CategoryScreen
            selectedCategories={selectedCategories}
            onToggleCategory={handleToggleCategory}
            onNext={() => {
              setCustomTitle(undefined);
              goTo('playlist');
            }}
            onBack={() => goTo('bpm')}
            isDark={isDark}
            showToast={showToast}
            lang={lang}
            targetBpm={targetBpm}
          />
        );
      case 'artists':
        return (
          <ArtistSelectScreen
            allSongs={MOCK_SONGS}
            targetBpm={targetBpm}
            selectedCategories={selectedCategories}
            preferredArtists={preferredArtists}
            onToggleArtist={handleToggleArtist}
            onClearArtists={() => setPreferredArtists([])}
            mode="edit"
            onDone={() => goTo('home')}
            onSkip={() => goTo('home')}
            onBack={() => goTo('home')}
            isDark={isDark}
            lang={lang}
          />
        );
      case 'playlist':
        return (
          <PlaylistScreen
            targetBpm={targetBpm}
            selectedCategories={selectedCategories}
            playlist={basePlaylist}
            recommendedSongs={recommendedSongs}
            currentPlayingSong={playingSong}
            isPlayingAudio={isPlaying}
            onPlaySong={handleTogglePreview}
            onToggleContinuousPlay={() => {
              if (!playingSong && basePlaylist[0]) setPlayingSong(basePlaylist[0]);
              setIsPlaying((p) => !p);
            }}
            onRemoveSong={(key) => setRemovedKeys((prev) => new Set(prev).add(key))}
            onAddSong={(song) => setAddedSongs((prev) => [...prev, song])}
            onReshuffle={() => setShuffleSeed((s) => s + 1)}
            onRefreshRecommendations={() => setShuffleSeed((s) => s + 1)}
            onBack={() => goTo('category')}
            isDark={isDark}
            showToast={showToast}
            lang={lang}
            initialPlaylistName={customTitle}
            preferredArtists={preferredArtists}
            onOpenArtistSelect={() => goTo('artists')}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Sticky Top Control Bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-2xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full bg-[#C4FF00] text-black text-[11px] font-bold tracking-wide">
              FLOW TESTER
            </span>
            <h1 className="text-[16px] font-bold tracking-tight font-display">
              PULSE 화면 플로우 검수
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex p-1 rounded-full bg-secondary border border-border/60">
              <button
                type="button"
                onClick={() => setViewMode('walkthrough')}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'walkthrough'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>단계별 테스트</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('storyboard')}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'storyboard'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>전체 플로우 한눈에</span>
              </button>
            </div>

            {/* BPM Zone Presets */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-secondary border border-border/60">
              {[
                { bpm: 120, dot: '#84CC16', label: '120' },
                { bpm: 155, dot: '#3B82F6', label: '155' },
                { bpm: 175, dot: '#FF4B4B', label: '175' },
              ].map((z) => (
                <button
                  key={z.bpm}
                  type="button"
                  onClick={() => {
                    setTargetBpm(z.bpm);
                    setRemovedKeys(new Set());
                    setAddedSongs([]);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-semibold tabular-nums flex items-center gap-1.5 transition-colors cursor-pointer ${
                    targetBpm === z.bpm
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: z.dot }} />
                  {z.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => setLang((l) => (l === 'ko' ? 'en' : 'ko'))}
            >
              {lang === 'ko' ? 'KO → EN' : 'EN → KO'}
            </Button>

            <Button
              type="button"
              variant="glass"
              size="icon-sm"
              onClick={() => setIsDark((d) => !d)}
              aria-label="테마 전환"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </Button>

            <Button type="button" variant="glass" size="icon-sm" onClick={handleReset} aria-label="초기화">
              <RotateCcw className="w-4 h-4" />
            </Button>

            <Button asChild variant="secondary" size="sm">
              <Link href="/">
                <span>실제 앱</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Interactive Flow Diagram Strip */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5">
        <Card className="p-3.5 rounded-[20px]">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            {FLOW_NODES.map((node, idx) => {
              const isActive = activeStep === node.id;
              return (
                <React.Fragment key={node.id}>
                  <button
                    type="button"
                    onClick={() => {
                      goTo(node.id);
                      if (viewMode === 'storyboard') {
                        document.getElementById(`flow-card-${node.id}`)?.scrollIntoView({
                          behavior: 'smooth',
                          inline: 'center',
                          block: 'nearest',
                        });
                      }
                    }}
                    className={`shrink-0 px-3.5 py-2 rounded-[14px] border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      isActive
                        ? 'bg-foreground text-background border-transparent shadow-sm'
                        : 'bg-secondary/60 text-foreground border-border/60 hover:bg-secondary'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-[#C4FF00] text-black'
                          : 'bg-background text-muted-foreground'
                      }`}
                    >
                      {node.order}
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold leading-tight flex items-center gap-1.5">
                        <span>{lang === 'ko' ? node.labelKo : node.labelEn}</span>
                        <span className="text-[10.5px] opacity-60 font-mono">{node.route}</span>
                      </div>
                      <div className="text-[11px] opacity-70 mt-0.5">
                        {lang === 'ko' ? node.descKo : node.descEn}
                      </div>
                    </div>
                  </button>

                  {idx < FLOW_NODES.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-muted-foreground/60 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </Card>
      </section>

      {/* Main Preview Area */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {viewMode === 'walkthrough' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            {/* Centered Interactive iPhone Frame */}
            <div className="flex flex-col items-center gap-4">
              <div className="w-full max-w-[404px] rounded-[42px] p-2 bg-zinc-900/90 dark:bg-zinc-800/80 shadow-[0_24px_64px_rgba(0,0,0,0.28)] border border-black/10 dark:border-white/10">
                <div className="w-full h-[760px] rounded-[34px] bg-background overflow-y-auto overflow-x-clip relative flex flex-col">
                  {renderScreen(activeStep)}
                </div>
              </div>

              {/* Quick Prev / Next Stepper */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  disabled={currentNodeIndex <= 0}
                  onClick={() => goTo(FLOW_NODES[Math.max(0, currentNodeIndex - 1)].id)}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>이전 화면</span>
                </Button>
                <span className="text-[12px] font-semibold text-muted-foreground tabular-nums px-2">
                  {currentNodeIndex + 1} / {FLOW_NODES.length}
                </span>
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  disabled={currentNodeIndex >= FLOW_NODES.length - 1}
                  onClick={() =>
                    goTo(FLOW_NODES[Math.min(FLOW_NODES.length - 1, currentNodeIndex + 1)].id)
                  }
                >
                  <span>다음 화면</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Live State & Flow Trail Sidebar */}
            <div className="space-y-4">
              <Card className="p-4 space-y-3">
                <h2 className="text-[14px] font-bold font-display">현재 테스트 상태</h2>
                <dl className="space-y-2 text-[12.5px]">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">현재 화면</dt>
                    <dd className="font-semibold font-mono">
                      {FLOW_NODES[currentNodeIndex]?.route}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">목표 BPM</dt>
                    <dd className="font-semibold tabular-nums">{targetBpm} BPM</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">선택 장르</dt>
                    <dd className="font-semibold">
                      {selectedCategories.length > 0 ? selectedCategories.join(', ') : '없음'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">선호 아티스트</dt>
                    <dd className="font-semibold truncate max-w-[160px]">
                      {preferredArtists.length > 0 ? preferredArtists.join(', ') : '없음'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">생성된 트랙</dt>
                    <dd className="font-semibold tabular-nums">{basePlaylist.length}곡 (샘플)</dd>
                  </div>
                </dl>
              </Card>

              <Card className="p-4 space-y-2.5">
                <h2 className="text-[14px] font-bold font-display">이동 기록</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {history.map((step, i) => {
                    const node = FLOW_NODES.find((n) => n.id === step);
                    return (
                      <React.Fragment key={`${step}-${i}`}>
                        <button
                          type="button"
                          onClick={() => goTo(step)}
                          className="px-2 py-0.5 rounded-full bg-secondary text-[11px] font-semibold hover:bg-foreground hover:text-background transition-colors cursor-pointer"
                        >
                          {node?.labelKo}
                        </button>
                        {i < history.length - 1 && (
                          <span className="text-muted-foreground text-[10px]">→</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-4 space-y-2">
                <h2 className="text-[14px] font-bold font-display">실제 라우트 바로 열기</h2>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ...FLOW_NODES.map((n) => ({ label: n.labelKo, href: n.route })),
                    { label: 'Rate Limit', href: '/rate-limit' },
                    { label: '404 페이지', href: '/not-a-real-route' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      className="px-2.5 py-2 rounded-[12px] bg-secondary/70 hover:bg-secondary text-[12px] font-medium flex items-center justify-between transition-colors"
                    >
                      <span className="truncate">{item.label}</span>
                      <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        ) : (
          /* Storyboard Mode: All 6 Screens Side-by-Side */
          <div className="flex items-start gap-6 overflow-x-auto pb-6">
            {FLOW_NODES.map((node, idx) => (
              <React.Fragment key={node.id}>
                <div id={`flow-card-${node.id}`} className="shrink-0 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-foreground text-background text-[11px] font-bold flex items-center justify-center">
                        {node.order}
                      </span>
                      <span className="text-[14px] font-bold font-display">
                        {lang === 'ko' ? node.labelKo : node.labelEn}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {node.route}
                      </span>
                    </div>
                    <Link
                      href={node.route}
                      target="_blank"
                      className="text-[11.5px] font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    >
                      <span>열기</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div className="w-[386px] rounded-[38px] p-2 bg-zinc-900/90 dark:bg-zinc-800/80 shadow-[0_16px_44px_rgba(0,0,0,0.2)] border border-black/10 dark:border-white/10">
                    <div className="w-full h-[740px] rounded-[30px] bg-background overflow-y-auto overflow-x-clip relative flex flex-col">
                      {renderScreen(node.id)}
                    </div>
                  </div>
                </div>

                {idx < FLOW_NODES.length - 1 && (
                  <div className="self-center shrink-0 flex flex-col items-center text-muted-foreground/60">
                    <ArrowRight className="w-6 h-6" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
