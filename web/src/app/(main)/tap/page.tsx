'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { TapTempoScreen } from '@/components/TapTempoScreen';
import { usePulse } from '@/components/PulseProvider';

export default function TapTempoPage() {
  const router = useRouter();
  const { targetBpm, handleConfirmTapBpm, isDark, handleToggleTheme, lang, handleToggleLang } =
    usePulse();

  return (
    <TapTempoScreen
      initialBpm={targetBpm}
      onConfirmBpm={handleConfirmTapBpm}
      onBack={() => router.push('/bpm')}
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      lang={lang}
      onToggleLang={handleToggleLang}
    />
  );
}
