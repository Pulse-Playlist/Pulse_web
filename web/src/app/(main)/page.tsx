'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { HomeScreen } from '@/components/HomeScreen';
import { usePulse } from '@/components/PulseProvider';

export default function HomePage() {
  const router = useRouter();
  const {
    isDark,
    handleToggleTheme,
    lang,
    handleToggleLang,
    handleOpenArtistEdit,
    preferredArtists,
    handleSelectCommunityPlaylist,
    communityPlaylists,
    handleLikePlaylist,
    allSongs,
    handlePlaySong,
    currentPlayingSong,
    isPlayingAudio,
  } = usePulse();

  return (
    <HomeScreen
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      lang={lang}
      onToggleLang={handleToggleLang}
      onStart={() => router.push('/bpm')}
      onOpenArtistSelect={() => handleOpenArtistEdit('/')}
      preferredArtistsCount={preferredArtists.length}
      onSelectPlaylist={handleSelectCommunityPlaylist}
      communityPlaylists={communityPlaylists}
      onLikePlaylist={handleLikePlaylist}
      totalSongsCount={allSongs.length || 22019}
      onSelectSongPreview={handlePlaySong}
      preferredArtists={preferredArtists}
      allSongs={allSongs}
      currentPlayingSong={currentPlayingSong}
      isPlayingAudio={isPlayingAudio}
    />
  );
}
