'use client';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Song, GenreTag, SongsResponse, AppLanguage, SavedPlaylist, getSongTitle, getSongKey } from '@/types/song';
import { generatePlaylist, getRecommendedSongs, getSongBpm, getBpmZoneColor } from '@/lib/playlistGenerator';
import { fetchAllSongsFromSupabase, getInstantCachedSongs } from '@/lib/supabaseSongs';
import { trackEvent, trackPageView } from '@/lib/analytics';
import { MiniPlayerDock } from '@/components/MiniPlayerDock';
import { BottomTabBar, AppStep } from '@/components/BottomTabBar';
import { Toast, ToastMessage } from '@/components/Toast';

const ARTIST_ONBOARDED_KEY = 'pulse_artists_onboarded';
const PLAYLIST_CACHE_KEY = 'pulse_community_playlists_v1';
const SESSION_PREFS_KEY = 'pulse_session_prefs_v1';
const VALID_CATEGORIES: GenreTag[] = ['hiphop', 'rock', 'band', 'kpop', 'edm', 'pop', 'jpop'];

const STEP_TO_PATH: Record<AppStep, string> = {
  home: '/',
  bpm: '/bpm',
  tap: '/tap',
  category: '/category',
  artists: '/artists',
  playlist: '/playlist',
};

function pathnameToStep(pathname: string): AppStep {
  if (pathname.startsWith('/bpm')) return 'bpm';
  if (pathname.startsWith('/category')) return 'category';
  if (pathname.startsWith('/tap')) return 'tap';
  if (pathname.startsWith('/artists')) return 'artists';
  if (pathname.startsWith('/playlist')) return 'playlist';
  return 'home';
}

export interface PulseContextValue {
  allSongs: Song[];
  isLoadingSongs: boolean;
  communityPlaylists: SavedPlaylist[];
  targetBpm: number;
  setTargetBpm: (bpm: number) => void;
  selectedCategories: GenreTag[];
  preferredArtists: string[];
  playlist: Song[];
  recommendedSongs: Song[];
  customPlaylistName: string;
  isDark: boolean;
  lang: AppLanguage;
  currentPlayingSong: Song | null;
  isPlayingAudio: boolean;
  artistReturnPath: string;
  showToast: (text: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  handleToggleTheme: () => void;
  handleToggleLang: () => void;
  handleToggleArtist: (artistName: string) => void;
  handleClearArtists: () => void;
  handleOpenArtistEdit: (fromPath?: string) => void;
  handleArtistsDone: (wasOnboarding: boolean) => void;
  handleArtistsSkip: () => void;
  handleSelectCommunityPlaylist: (selected: SavedPlaylist) => void;
  handleLikePlaylist: (id: string) => Promise<void>;
  handleSavedToFeed: (saved: SavedPlaylist) => void;
  handlePlaySong: (song: Song) => void;
  handleToggleContinuousPlay: () => void;
  handleToggleCategory: (cat: GenreTag) => void;
  handleGeneratePlaylist: () => Promise<void>;
  ensurePlaylist: () => void;
  loadSharedPlaylist: (bpmParam: string | null, catsParam: string | null) => void;
  handleReshuffle: () => void;
  handleRefreshRecommendations: () => void;
  handleRemoveSong: (songKey: string) => void;
  handleAddSong: (song: Song) => void;
  handleConfirmTapBpm: (measured: number) => void;
}

const PulseContext = createContext<PulseContextValue | null>(null);

export function usePulse(): PulseContextValue {
  const ctx = useContext(PulseContext);
  if (!ctx) {
    throw new Error('usePulse must be used within PulseProvider');
  }
  return ctx;
}

export function PulseProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeStep = pathnameToStep(pathname);

  const [isReady, setIsReady] = useState(false);
  const [artistReturnPath, setArtistReturnPath] = useState<string>('/');

  // Songs & Community Feed
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [isLoadingSongs, setIsLoadingSongs] = useState(true);
  const [communityPlaylists, setCommunityPlaylists] = useState<SavedPlaylist[]>([]);

  // User input settings
  const [targetBpm, setTargetBpmState] = useState<number>(160);
  const [selectedCategories, setSelectedCategories] = useState<GenreTag[]>(['hiphop', 'rock', 'band']);
  const [preferredArtists, setPreferredArtists] = useState<string[]>([]);

  // Playlist & Recommendations
  const [playlist, setPlaylist] = useState<Song[]>([]);
  const [recommendedSongs, setRecommendedSongs] = useState<Song[]>([]);
  const [customPlaylistName, setCustomPlaylistName] = useState<string>('');

  // Playback & UI prefs
  const [isContinuousPlay, setIsContinuousPlay] = useState<boolean>(true);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [lang, setLang] = useState<AppLanguage>('ko');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Audio preview state
  const [currentPlayingSong, setCurrentPlayingSong] = useState<Song | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [duration, setDuration] = useState(30);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Synchronized refs for audio callbacks to prevent stale closures
  const playlistRef = useRef<Song[]>(playlist);
  const currentPlayingSongRef = useRef<Song | null>(currentPlayingSong);
  const isContinuousPlayRef = useRef<boolean>(isContinuousPlay);
  const langRef = useRef<AppLanguage>(lang);

  useEffect(() => { playlistRef.current = playlist; }, [playlist]);
  useEffect(() => { currentPlayingSongRef.current = currentPlayingSong; }, [currentPlayingSong]);
  useEffect(() => { isContinuousPlayRef.current = isContinuousPlay; }, [isContinuousPlay]);
  useEffect(() => { langRef.current = lang; }, [lang]);

  // Track route page views in Firebase Analytics
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  const showToast = useCallback(
    (text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      setToast({
        id: `${Date.now()}-${Math.random()}`,
        text,
        type: type === 'error' ? 'warning' : type,
      });
    },
    []
  );

  // Persist BPM & categories in sessionStorage so refreshes on /bpm, /category, /playlist keep choices
  const saveSessionPrefs = useCallback((bpm: number, cats: GenreTag[]) => {
    try {
      sessionStorage.setItem(SESSION_PREFS_KEY, JSON.stringify({ bpm, cats }));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setTargetBpm = useCallback(
    (bpm: number) => {
      setTargetBpmState(bpm);
      setSelectedCategories((cats) => {
        saveSessionPrefs(bpm, cats);
        return cats;
      });
    },
    [saveSessionPrefs]
  );

  // Hydrate theme, language, artists, session prefs, and handle initial onboarding / legacy shared links
  useEffect(() => {
    try {
      const storedTheme = localStorage.getItem('pulse_theme');
      if (storedTheme === 'light') {
        setIsDark(false);
        document.documentElement.classList.remove('dark');
      } else {
        setIsDark(true);
        document.documentElement.classList.add('dark');
      }

      const storedLang = localStorage.getItem('pulse_lang');
      if (storedLang === 'en' || storedLang === 'ko') {
        setLang(storedLang);
      }

      const storedSession = sessionStorage.getItem(SESSION_PREFS_KEY);
      if (storedSession) {
        const parsed = JSON.parse(storedSession);
        if (typeof parsed?.bpm === 'number' && parsed.bpm >= 60 && parsed.bpm <= 220) {
          setTargetBpmState(parsed.bpm);
        }
        if (Array.isArray(parsed?.cats)) {
          const valid = parsed.cats.filter((c: unknown): c is GenreTag =>
            VALID_CATEGORIES.includes(c as GenreTag)
          );
          if (valid.length > 0) setSelectedCategories(valid.slice(0, 3));
        }
      }

      let hasStoredArtists = false;
      const storedArtists = localStorage.getItem('pulse_preferred_artists');
      if (storedArtists) {
        const parsed = JSON.parse(storedArtists);
        if (Array.isArray(parsed)) {
          const artists = parsed.filter((x): x is string => typeof x === 'string');
          setPreferredArtists(artists);
          hasStoredArtists = artists.length > 0;
        }
      }

      const params = new URLSearchParams(window.location.search);
      const isSharedLink = params.has('bpm') || params.has('cats');

      // Legacy root shared links (/?bpm=160&cats=hiphop) redirect to /playlist
      if (window.location.pathname === '/' && isSharedLink) {
        router.replace(`/playlist${window.location.search}`);
        setIsReady(true);
        return;
      }

      // First-visit onboarding only when landing on / without shared params
      const onboarded = localStorage.getItem(ARTIST_ONBOARDED_KEY) === '1' || hasStoredArtists;
      if (window.location.pathname === '/' && !onboarded && !isSharedLink) {
        router.replace('/artists?onboarding=1');
      }
    } catch {
      // Ignore storage errors
    }
    setIsReady(true);
  }, [router]);

  const markArtistsOnboarded = useCallback(() => {
    try {
      localStorage.setItem(ARTIST_ONBOARDED_KEY, '1');
    } catch {
      // Ignore
    }
  }, []);

  const handleOpenArtistEdit = useCallback(
    (fromPath?: string) => {
      const origin = fromPath || pathname || '/';
      setArtistReturnPath(origin.startsWith('/artists') ? '/' : origin);
      router.push('/artists');
    },
    [pathname, router]
  );

  const handleArtistsDone = useCallback(
    (wasOnboarding: boolean) => {
      markArtistsOnboarded();
      trackEvent('save_artists', { count: preferredArtists.length, onboarding: wasOnboarding });
      router.push(wasOnboarding ? '/' : artistReturnPath || '/');
      showToast(
        preferredArtists.length > 0
          ? lang === 'ko'
            ? `최애 아티스트 ${preferredArtists.length}팀이 저장됐어요. 다음 플레이리스트부터 반영돼요!`
            : `Saved ${preferredArtists.length} favorite artists. They'll shape your playlists!`
          : lang === 'ko'
          ? '아티스트 취향이 초기화됐어요'
          : 'Artist preferences cleared',
        'success'
      );
    },
    [artistReturnPath, lang, markArtistsOnboarded, preferredArtists.length, router, showToast]
  );

  const handleArtistsSkip = useCallback(() => {
    markArtistsOnboarded();
    router.push('/');
  }, [markArtistsOnboarded, router]);

  const handleToggleArtist = useCallback((artistName: string) => {
    setPreferredArtists((prev) => {
      const next = prev.includes(artistName)
        ? prev.filter((a) => a !== artistName)
        : [...prev, artistName];
      try {
        localStorage.setItem('pulse_preferred_artists', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const handleClearArtists = useCallback(() => {
    setPreferredArtists([]);
    try {
      localStorage.removeItem('pulse_preferred_artists');
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        if (next) {
          document.documentElement.classList.add('dark');
          localStorage.setItem('pulse_theme', 'dark');
        } else {
          document.documentElement.classList.remove('dark');
          localStorage.setItem('pulse_theme', 'light');
        }
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const handleToggleLang = useCallback(() => {
    setLang((prev) => {
      const next: AppLanguage = prev === 'ko' ? 'en' : 'ko';
      try {
        localStorage.setItem('pulse_lang', next);
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  // Audio playback
  const playTrackInternal = useCallback(
    (song: Song) => {
      if (!audioRef.current) return;
      const audio = audioRef.current;

      if (!song.preview_url) {
        showToast(
          langRef.current === 'ko'
            ? '이 곡은 미리듣기를 지원하지 않습니다'
            : 'Preview not available for this track',
          'info'
        );
        return;
      }

      audio.pause();
      audio.src = song.preview_url;
      audio.load();
      audio
        .play()
        .then(() => {
          setCurrentPlayingSong(song);
          setIsPlayingAudio(true);
          trackEvent('play_preview', { bpm: getSongBpm(song), genre: song.genre_tag });
        })
        .catch((err) => {
          console.warn('Playback error:', err);
          setIsPlayingAudio(false);
        });
    },
    [showToast]
  );

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const onLoadedMetadata = () => setDuration(audio.duration || 30);

    const onEnded = () => {
      if (isContinuousPlayRef.current && playlistRef.current.length > 0) {
        const current = currentPlayingSongRef.current;
        const list = playlistRef.current;
        const currentKey = current ? getSongKey(current) : '';
        const idx = list.findIndex((s) => getSongKey(s) === currentKey);

        if (idx !== -1) {
          const nextSong = list[(idx + 1) % list.length];
          if (nextSong?.preview_url) {
            audio.pause();
            audio.src = nextSong.preview_url;
            audio.load();
            audio
              .play()
              .then(() => {
                setCurrentPlayingSong(nextSong);
                setIsPlayingAudio(true);
                const title = getSongTitle(nextSong, langRef.current);
                showToast(
                  langRef.current === 'ko' ? `▶️ 다음 곡: ${title}` : `▶️ Next: ${title}`,
                  'info'
                );
              })
              .catch(() => setIsPlayingAudio(false));
            return;
          }
        }
      }
      setIsPlayingAudio(false);
    };

    const onError = () => {
      setIsPlayingAudio(false);
      showToast(
        langRef.current === 'ko'
          ? '미리듣기 음원을 재생할 수 없습니다'
          : 'Could not stream preview audio',
        'warning'
      );
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.src = '';
    };
  }, [showToast]);

  // Fetch community playlists + hydrate instant songs cache
  useEffect(() => {
    try {
      const cached = localStorage.getItem(PLAYLIST_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCommunityPlaylists(parsed);
        }
      }
    } catch {
      // ignore
    }

    const instantSongs = getInstantCachedSongs();
    if (instantSongs.length > 0) {
      setAllSongs((prev) => (prev.length > 0 ? prev : instantSongs));
    }

    async function loadCommunityPlaylists() {
      try {
        const res = await fetch('/api/playlists');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.playlists)) {
            setCommunityPlaylists(data.playlists);
            try {
              localStorage.setItem(PLAYLIST_CACHE_KEY, JSON.stringify(data.playlists));
            } catch {
              // ignore quota errors
            }
          }
        }
      } catch (err) {
        console.warn('Failed to load community playlists:', err);
      }
    }
    loadCommunityPlaylists();
  }, []);

  // Fetch full song database once at layout mount
  useEffect(() => {
    async function loadSongs() {
      try {
        setIsLoadingSongs(true);
        let songs = await fetchAllSongsFromSupabase((partial) => {
          if (partial.length > 0) {
            setAllSongs(partial);
          }
        });

        if (songs.length === 0) {
          const res = await fetch('/api/songs');
          if (res.ok) {
            const data: SongsResponse = await res.json();
            songs = data.songs || [];
          }
        }

        if (songs.length === 0) {
          throw new Error('곡 데이터베이스 로드 실패');
        }
        setAllSongs(songs);
      } catch (err) {
        console.error('Failed to load songs:', err);
        showToast(
          langRef.current === 'ko'
            ? '곡 목록을 불러오지 못했습니다. 다시 시도해 주세요.'
            : 'Failed to load songs database.',
          'warning'
        );
      } finally {
        setIsLoadingSongs(false);
      }
    }
    loadSongs();
  }, [showToast]);

  const buildAndSetPlaylist = useCallback(
    (songsPool: Song[], bpm: number, cats: GenreTag[], artists: string[], recLimit = 8) => {
      const nextPlaylist = generatePlaylist(songsPool, bpm, cats, artists);
      const recs = getRecommendedSongs(songsPool, bpm, cats, nextPlaylist, recLimit, artists);
      setPlaylist(nextPlaylist);
      setRecommendedSongs(recs);
      setCustomPlaylistName(
        langRef.current === 'ko' ? `PULSE ${bpm} BPM 러닝 믹스` : `PULSE ${bpm} BPM Mix`
      );
      return nextPlaylist;
    },
    []
  );

  const ensurePlaylist = useCallback(() => {
    if (playlist.length === 0 && allSongs.length > 0) {
      buildAndSetPlaylist(allSongs, targetBpm, selectedCategories, preferredArtists);
    }
  }, [allSongs, buildAndSetPlaylist, playlist.length, preferredArtists, selectedCategories, targetBpm]);

  const loadSharedPlaylist = useCallback(
    (bpmParam: string | null, catsParam: string | null) => {
      if (allSongs.length === 0) return;

      let activeBpm = 160;
      if (bpmParam) {
        const parsedBpm = parseInt(bpmParam, 10);
        if (!isNaN(parsedBpm) && parsedBpm >= 60 && parsedBpm <= 220) {
          activeBpm = parsedBpm;
          setTargetBpmState(activeBpm);
        }
      }

      let activeCats: GenreTag[] = ['hiphop', 'rock', 'band'];
      if (catsParam) {
        const parsed = catsParam
          .split(',')
          .map((c) => c.trim().toLowerCase() as GenreTag)
          .filter((c) => VALID_CATEGORIES.includes(c));
        if (parsed.length > 0) {
          activeCats = parsed.slice(0, 3);
          setSelectedCategories(activeCats);
        }
      }

      saveSessionPrefs(activeBpm, activeCats);
      buildAndSetPlaylist(allSongs, activeBpm, activeCats, []);
      showToast(
        langRef.current === 'ko'
          ? `공유받은 ${activeBpm} BPM 러닝 믹스를 열었어요!`
          : `Loaded shared ${activeBpm} BPM running mix!`,
        'success'
      );
    },
    [allSongs, buildAndSetPlaylist, saveSessionPrefs, showToast]
  );

  const handleSelectCommunityPlaylist = useCallback(
    (selected: SavedPlaylist) => {
      setTargetBpmState(selected.bpm);
      setSelectedCategories(selected.categories);
      saveSessionPrefs(selected.bpm, selected.categories);
      setPlaylist(selected.songs);
      setCustomPlaylistName(selected.name);
      setRecommendedSongs(
        getRecommendedSongs(allSongs, selected.bpm, selected.categories, selected.songs, 8)
      );
      trackEvent('open_community_playlist', { playlist_id: selected.id, bpm: selected.bpm });
      router.push('/playlist');
      showToast(
        lang === 'ko'
          ? `"${selected.name}" 플레이리스트를 열었어요!`
          : `Loaded "${selected.name}" playlist!`,
        'success'
      );
    },
    [allSongs, lang, router, saveSessionPrefs, showToast]
  );

  const handleLikePlaylist = useCallback(async (id: string) => {
    trackEvent('like_playlist', { playlist_id: id });
    setCommunityPlaylists((prev) =>
      prev.map((p) => (p.id === id ? { ...p, likes: (p.likes || 0) + 1 } : p))
    );

    try {
      const res = await fetch('/api/playlists', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (res.status === 429) {
        const retry = Math.min(120, Math.max(5, parseInt(res.headers.get('Retry-After') || '15', 10) || 15));
        window.location.href = `/rate-limit?retry=${retry}`;
      }
    } catch (err) {
      console.warn('Failed to PATCH likes:', err);
    }
  }, []);

  const handleSavedToFeed = useCallback((saved: SavedPlaylist) => {
    setCommunityPlaylists((prev) => {
      const next = [saved, ...prev.filter((p) => p.id !== saved.id)];
      try {
        localStorage.setItem(PLAYLIST_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handlePlaySong = useCallback(
    (song: Song) => {
      if (!audioRef.current) return;
      const audio = audioRef.current;

      if (currentPlayingSong && getSongKey(currentPlayingSong) === getSongKey(song)) {
        if (isPlayingAudio) {
          audio.pause();
          setIsPlayingAudio(false);
        } else {
          audio.play().then(() => setIsPlayingAudio(true)).catch(() => setIsPlayingAudio(false));
        }
        return;
      }

      playTrackInternal(song);
    },
    [currentPlayingSong, isPlayingAudio, playTrackInternal]
  );

  const handleToggleContinuousPlay = useCallback(() => {
    setIsContinuousPlay(true);
    if (!audioRef.current) return;

    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else if (currentPlayingSong) {
      audioRef.current.play().then(() => setIsPlayingAudio(true)).catch(() => setIsPlayingAudio(false));
    } else if (playlist.length > 0) {
      playTrackInternal(playlist[0]);
    }
  }, [currentPlayingSong, isPlayingAudio, playlist, playTrackInternal]);

  const handlePlayNextSong = useCallback(() => {
    if (playlist.length > 0) {
      const current = currentPlayingSongRef.current;
      if (!current) {
        playTrackInternal(playlist[0]);
        return;
      }
      const currentKey = getSongKey(current);
      const idx = playlist.findIndex((s) => getSongKey(s) === currentKey);
      playTrackInternal(playlist[idx !== -1 ? (idx + 1) % playlist.length : 0]);
    } else if (allSongs.length > 0) {
      const newPlaylist = buildAndSetPlaylist(allSongs, targetBpm, selectedCategories, preferredArtists);
      if (newPlaylist.length > 0) playTrackInternal(newPlaylist[0]);
    }
  }, [allSongs, buildAndSetPlaylist, playTrackInternal, playlist, preferredArtists, selectedCategories, targetBpm]);

  const handleToggleMiniPlayerPlay = useCallback(() => {
    if (!audioRef.current) return;

    if (!currentPlayingSong) {
      if (playlist.length > 0) {
        playTrackInternal(playlist[0]);
        return;
      }
      if (allSongs.length > 0) {
        const newPlaylist = buildAndSetPlaylist(allSongs, targetBpm, selectedCategories, preferredArtists);
        if (newPlaylist.length > 0) playTrackInternal(newPlaylist[0]);
      }
      return;
    }

    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play().then(() => setIsPlayingAudio(true)).catch(() => setIsPlayingAudio(false));
    }
  }, [allSongs, buildAndSetPlaylist, currentPlayingSong, isPlayingAudio, playTrackInternal, playlist, preferredArtists, selectedCategories, targetBpm]);

  const handleCloseMiniPlayer = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingAudio(false);
    setCurrentPlayingSong(null);
  }, []);

  const handleSelectTabStep = useCallback(
    (nextStep: AppStep) => {
      if (nextStep === 'playlist') {
        ensurePlaylist();
        router.push('/playlist');
        return;
      }
      if (nextStep === 'artists') {
        handleOpenArtistEdit(pathname);
        return;
      }
      router.push(STEP_TO_PATH[nextStep]);
    },
    [ensurePlaylist, handleOpenArtistEdit, pathname, router]
  );

  const handleOpenPlaylistFromMiniPlayer = useCallback(() => {
    ensurePlaylist();
    router.push('/playlist');
  }, [ensurePlaylist, router]);

  const handleToggleCategory = useCallback(
    (cat: GenreTag) => {
      setSelectedCategories((prev) => {
        if (prev.includes(cat)) {
          const next = prev.filter((c) => c !== cat);
          saveSessionPrefs(targetBpm, next);
          return next;
        }
        if (prev.length >= 3) {
          showToast(
            lang === 'ko' ? '최대 3개까지 선택할 수 있어요' : 'You can select up to 3 genres',
            'warning'
          );
          return prev;
        }
        const next = [...prev, cat];
        saveSessionPrefs(targetBpm, next);
        return next;
      });
    },
    [lang, saveSessionPrefs, showToast, targetBpm]
  );

  const handleGeneratePlaylist = useCallback(async () => {
    if (!selectedCategories.length) {
      showToast(
        lang === 'ko' ? '장르를 1개 이상 선택해 주세요' : 'Please select at least 1 genre',
        'warning'
      );
      return;
    }

    let songsPool = allSongs;
    if (songsPool.length === 0) {
      showToast(
        lang === 'ko' ? '음원 데이터베이스 연결 중입니다...' : 'Connecting to song database...',
        'info'
      );
      songsPool = await fetchAllSongsFromSupabase();
      if (songsPool.length > 0) {
        setAllSongs(songsPool);
      }
    }

    const newPlaylist = buildAndSetPlaylist(songsPool, targetBpm, selectedCategories, preferredArtists);
    trackEvent('generate_playlist', {
      bpm: targetBpm,
      genres: selectedCategories.join(','),
      track_count: newPlaylist.length,
      favorite_artists_count: preferredArtists.length,
    });
    router.push('/playlist');
    showToast(
      preferredArtists.length > 0
        ? lang === 'ko'
          ? `최애 아티스트 ${preferredArtists.length}팀 취향이 반영된 ${targetBpm} BPM ${newPlaylist.length}곡 완성!`
          : `Generated ${newPlaylist.length} tracks at ${targetBpm} BPM with your favorite artists!`
        : lang === 'ko'
        ? `${targetBpm} BPM ${newPlaylist.length}곡 플레이리스트가 완성되었어요!`
        : `Generated ${newPlaylist.length} tracks at ${targetBpm} BPM!`,
      'success'
    );
  }, [allSongs, buildAndSetPlaylist, lang, preferredArtists, router, selectedCategories, showToast, targetBpm]);

  const handleReshuffle = useCallback(() => {
    const newPlaylist = buildAndSetPlaylist(allSongs, targetBpm, selectedCategories, preferredArtists, 10);
    trackEvent('reshuffle_playlist', { bpm: targetBpm, genres: selectedCategories.join(',') });
    showToast(
      lang === 'ko'
        ? `${targetBpm}±2 BPM ${newPlaylist.length}곡으로 다시 섞었어요!`
        : `Reshuffled ${newPlaylist.length} tracks at ${targetBpm}±2 BPM!`,
      'success'
    );
  }, [allSongs, buildAndSetPlaylist, lang, preferredArtists, selectedCategories, showToast, targetBpm]);

  const handleRefreshRecommendations = useCallback(() => {
    const recs = getRecommendedSongs(allSongs, targetBpm, selectedCategories, playlist, 10, preferredArtists);
    setRecommendedSongs(recs);
    showToast(
      lang === 'ko' ? '추천곡 목록을 새로고침했어요' : 'Refreshed recommended tracks',
      'info'
    );
  }, [allSongs, lang, playlist, preferredArtists, selectedCategories, showToast, targetBpm]);

  const handleRemoveSong = useCallback(
    (songKey: string) => {
      const removedSong = playlist.find((s) => getSongKey(s) === songKey);
      if (removedSong && currentPlayingSong && getSongKey(currentPlayingSong) === getSongKey(removedSong)) {
        handleCloseMiniPlayer();
      }
      const updated = playlist.filter((s) => getSongKey(s) !== songKey);
      setPlaylist(updated);
      setRecommendedSongs(
        getRecommendedSongs(allSongs, targetBpm, selectedCategories, updated, 10, preferredArtists)
      );
      showToast(
        lang === 'ko' ? '곡이 목록에서 삭제되었어요' : 'Track removed from playlist',
        'info'
      );
    },
    [allSongs, currentPlayingSong, handleCloseMiniPlayer, lang, playlist, preferredArtists, selectedCategories, showToast, targetBpm]
  );

  const handleAddSong = useCallback(
    (song: Song) => {
      const targetKey = getSongKey(song);
      setPlaylist((prev) => [...prev, song]);
      setRecommendedSongs((prev) => prev.filter((s) => getSongKey(s) !== targetKey));
      const songTitle = getSongTitle(song, lang);
      showToast(
        lang === 'ko'
          ? `'${songTitle}' 곡이 플레이리스트에 추가되었어요!`
          : `Added '${songTitle}' to playlist!`,
        'success'
      );
    },
    [lang, showToast]
  );

  const handleConfirmTapBpm = useCallback(
    (measured: number) => {
      setTargetBpm(measured);
      trackEvent('confirm_tap_bpm', { bpm: measured });
      showToast(
        lang === 'ko' ? `${measured} BPM으로 설정되었습니다` : `Cadence set to ${measured} BPM`,
        'success'
      );
      router.push('/category');
    },
    [lang, router, setTargetBpm, showToast]
  );

  const activeBpm = currentPlayingSong ? getSongBpm(currentPlayingSong) || targetBpm : targetBpm;
  const activeZoneColor = getBpmZoneColor(activeBpm);

  return (
    <PulseContext.Provider
      value={{
        allSongs,
        isLoadingSongs,
        communityPlaylists,
        targetBpm,
        setTargetBpm,
        selectedCategories,
        preferredArtists,
        playlist,
        recommendedSongs,
        customPlaylistName,
        isDark,
        lang,
        currentPlayingSong,
        isPlayingAudio,
        artistReturnPath,
        showToast,
        handleToggleTheme,
        handleToggleLang,
        handleToggleArtist,
        handleClearArtists,
        handleOpenArtistEdit,
        handleArtistsDone,
        handleArtistsSkip,
        handleSelectCommunityPlaylist,
        handleLikePlaylist,
        handleSavedToFeed,
        handlePlaySong,
        handleToggleContinuousPlay,
        handleToggleCategory,
        handleGeneratePlaylist,
        ensurePlaylist,
        loadSharedPlaylist,
        handleReshuffle,
        handleRefreshRecommendations,
        handleRemoveSong,
        handleAddSong,
        handleConfirmTapBpm,
      }}
    >
      <div className="min-h-screen w-full bg-zinc-200 dark:bg-[#070709] flex justify-center items-start transition-colors duration-200">
        <div
          className={`max-w-[430px] w-full mx-auto min-h-dvh overflow-x-hidden shadow-2xl border-x border-zinc-300/80 dark:border-zinc-800/80 bg-white dark:bg-[#000000] relative flex flex-col ${
            currentPlayingSong ? 'pb-36' : 'pb-24'
          }`}
        >
          <Toast toast={toast} onClose={() => setToast(null)} />

          {!isReady ? (
            <div className="flex-1 flex flex-col px-5 pt-5 space-y-6 animate-pulse select-none">
              <div className="flex items-end justify-between pt-2">
                <div className="space-y-2">
                  <div className="w-24 h-3 rounded-full bg-zinc-200 dark:bg-zinc-800/80" />
                  <div className="w-16 h-8 rounded-xl bg-zinc-200 dark:bg-zinc-800/80" />
                </div>
                <div className="flex gap-2">
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800/80" />
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800/80" />
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800/80" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="aspect-[3/4] rounded-[20px] bg-zinc-200/70 dark:bg-zinc-900/90" />
                <div className="aspect-[3/4] rounded-[20px] bg-zinc-200/70 dark:bg-zinc-900/90" />
              </div>
              <div className="space-y-3">
                <div className="w-40 h-5 rounded-lg bg-zinc-200 dark:bg-zinc-800/80" />
                <div className="h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900/70" />
                <div className="h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900/70" />
                <div className="h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900/70" />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col w-full">{children}</div>
          )}

          <MiniPlayerDock
            currentSong={currentPlayingSong}
            isPlaying={isPlayingAudio}
            audioRef={audioRef}
            duration={duration}
            onTogglePlay={handleToggleMiniPlayerPlay}
            onClose={handleCloseMiniPlayer}
            onNext={handlePlayNextSong}
            lang={lang}
            onOpenPlaylist={handleOpenPlaylistFromMiniPlayer}
            targetBpm={targetBpm}
          />

          <BottomTabBar
            activeStep={activeStep}
            onSelectStep={handleSelectTabStep}
            lang={lang}
            isDark={isDark}
            activeZoneColor={activeZoneColor}
          />
        </div>
      </div>
    </PulseContext.Provider>
  );
}
