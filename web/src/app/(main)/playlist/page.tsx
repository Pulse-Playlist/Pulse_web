'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PlaylistScreen } from '@/components/PlaylistScreen';
import { usePulse } from '@/components/PulseProvider';

function PlaylistPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bpmParam = searchParams.get('bpm');
  const catsParam = searchParams.get('cats');
  const appliedShareKeyRef = useRef<string | null>(null);

  const {
    allSongs,
    isLoadingSongs,
    targetBpm,
    selectedCategories,
    playlist,
    recommendedSongs,
    currentPlayingSong,
    isPlayingAudio,
    isContinuousPlay,
    handlePlaySong,
    handleToggleContinuousPlay,
    handleRemoveSong,
    handleAddSong,
    handleReshuffle,
    handleRefreshRecommendations,
    isDark,
    handleToggleTheme,
    showToast,
    lang,
    handleToggleLang,
    customPlaylistName,
    handleSavedToFeed,
    preferredArtists,
    handleOpenArtistEdit,
    ensurePlaylist,
    loadSharedPlaylist,
  } = usePulse();

  // Wait until full song DB finishes loading (or at least populated) before generating shared/direct playlist
  useEffect(() => {
    if (isLoadingSongs || allSongs.length === 0) return;

    if (bpmParam || catsParam) {
      const shareKey = `${bpmParam || ''}::${catsParam || ''}`;
      if (appliedShareKeyRef.current !== shareKey) {
        appliedShareKeyRef.current = shareKey;
        loadSharedPlaylist(bpmParam, catsParam);
      }
      return;
    }

    if (playlist.length === 0) {
      ensurePlaylist();
    }
  }, [allSongs.length, bpmParam, catsParam, ensurePlaylist, isLoadingSongs, loadSharedPlaylist, playlist.length]);

  return (
    <PlaylistScreen
      targetBpm={targetBpm}
      selectedCategories={selectedCategories}
      playlist={playlist}
      recommendedSongs={recommendedSongs}
      currentPlayingSong={currentPlayingSong}
      isPlayingAudio={isPlayingAudio}
      isContinuousPlay={isContinuousPlay}
      onPlaySong={handlePlaySong}
      onToggleContinuousPlay={handleToggleContinuousPlay}
      onRemoveSong={handleRemoveSong}
      onAddSong={handleAddSong}
      onReshuffle={handleReshuffle}
      onRefreshRecommendations={handleRefreshRecommendations}
      onBack={() => router.push('/category')}
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      showToast={showToast}
      lang={lang}
      onToggleLang={handleToggleLang}
      initialPlaylistName={customPlaylistName}
      onSavedToFeed={handleSavedToFeed}
      preferredArtists={preferredArtists}
      onOpenArtistSelect={() => handleOpenArtistEdit('/playlist')}
    />
  );
}

export default function PlaylistPage() {
  return (
    <Suspense fallback={null}>
      <PlaylistPageContent />
    </Suspense>
  );
}
