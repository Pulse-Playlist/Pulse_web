'use client';

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArtistSelectScreen } from '@/components/ArtistSelectScreen';
import { usePulse } from '@/components/PulseProvider';
import { GenreTag } from '@/types/song';

// Stable empty array so ArtistSelectScreen shows artists across every genre
const NO_GENRE_FILTER: GenreTag[] = [];

function ArtistsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOnboarding = searchParams.get('onboarding') === '1';

  const {
    allSongs,
    targetBpm,
    preferredArtists,
    handleToggleArtist,
    handleClearArtists,
    handleArtistsDone,
    handleArtistsSkip,
    artistReturnPath,
    isDark,
    handleToggleTheme,
    lang,
    handleToggleLang,
  } = usePulse();

  return (
    <ArtistSelectScreen
      allSongs={allSongs}
      targetBpm={targetBpm}
      selectedCategories={NO_GENRE_FILTER}
      preferredArtists={preferredArtists}
      onToggleArtist={handleToggleArtist}
      onClearArtists={handleClearArtists}
      mode={isOnboarding ? 'onboarding' : 'edit'}
      onDone={() => handleArtistsDone(isOnboarding)}
      onSkip={handleArtistsSkip}
      onBack={() => router.push(artistReturnPath || '/')}
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      lang={lang}
      onToggleLang={handleToggleLang}
    />
  );
}

export default function ArtistsPage() {
  return (
    <Suspense fallback={null}>
      <ArtistsPageContent />
    </Suspense>
  );
}
