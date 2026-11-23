'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { BpmScreen } from '@/components/BpmScreen';
import { usePulse } from '@/components/PulseProvider';

export default function BpmPage() {
  const router = useRouter();
  const { targetBpm, setTargetBpm, isDark, handleToggleTheme, lang, handleToggleLang } = usePulse();

  return (
    <BpmScreen
      bpm={targetBpm}
      onChangeBpm={setTargetBpm}
      onOpenTapTempo={() => router.push('/tap')}
      onNext={() => router.push('/category')}
      onBack={() => router.push('/')}
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      lang={lang}
      onToggleLang={handleToggleLang}
    />
  );
}
