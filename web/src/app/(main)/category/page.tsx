'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { CategoryScreen } from '@/components/CategoryScreen';
import { usePulse } from '@/components/PulseProvider';

export default function CategoryPage() {
  const router = useRouter();
  const {
    selectedCategories,
    handleToggleCategory,
    handleGeneratePlaylist,
    isDark,
    showToast,
    lang,
    targetBpm,
  } = usePulse();

  return (
    <CategoryScreen
      selectedCategories={selectedCategories}
      onToggleCategory={handleToggleCategory}
      onNext={handleGeneratePlaylist}
      onBack={() => router.push('/bpm')}
      isDark={isDark}
      showToast={showToast}
      lang={lang}
      targetBpm={targetBpm}
    />
  );
}
