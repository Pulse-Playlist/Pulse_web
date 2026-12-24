'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronLeft, RotateCcw, Check, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { playTapKick } from '@/lib/soundEffects';
import { getBpmZoneColor, getReadableZoneColor } from '@/lib/playlistGenerator';
import { AppLanguage } from '@/types/song';
import { Button } from '@/components/ui/button';

interface TapTempoScreenProps {
  initialBpm?: number;
  onConfirmBpm: (bpm: number) => void;
  onBack: () => void;
  isDark: boolean;
  lang?: AppLanguage;
}

interface FloatingBadge {
  id: number;
  text: string;
  color: string;
}

interface ShockwaveRing {
  id: number;
}

export const TapTempoScreen: React.FC<TapTempoScreenProps> = ({
  initialBpm = 160,
  onConfirmBpm,
  onBack,
  isDark,
  lang = 'ko',
}) => {
  const [taps, setTaps] = useState<number[]>([]);
  const [measuredBpm, setMeasuredBpm] = useState<number | null>(null);
  const [floatingBadges, setFloatingBadges] = useState<FloatingBadge[]>([]);
  const [shockwaves, setShockwaves] = useState<ShockwaveRing[]>([]);
  const [comboCount, setComboCount] = useState(0);

  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetTaps = useCallback(() => {
    setTaps([]);
    setMeasuredBpm(null);
    setComboCount(0);
    setFloatingBadges([]);
    setShockwaves([]);
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  const currentEffectiveBpm = measuredBpm || initialBpm;
  const activeColor = getBpmZoneColor(currentEffectiveBpm);
  const readableActiveColor = getReadableZoneColor(currentEffectiveBpm, isDark);

  const auraGlow =
    currentEffectiveBpm <= 130
      ? isDark
        ? 'rgba(196, 255, 0, 0.2)'
        : 'rgba(132, 204, 22, 0.16)'
      : currentEffectiveBpm <= 160
      ? isDark
        ? 'rgba(59, 130, 246, 0.22)'
        : 'rgba(59, 130, 246, 0.14)'
      : isDark
      ? 'rgba(255, 75, 75, 0.22)'
      : 'rgba(255, 75, 75, 0.14)';

  const handleTap = () => {
    const now = performance.now();
    const newTapCount = taps.length + 1;

    playTapKick(newTapCount);

    const waveId = Date.now() + Math.random();
    setShockwaves((prev) => [...prev.slice(-4), { id: waveId }]);
    setTimeout(() => {
      setShockwaves((prev) => prev.filter((w) => w.id !== waveId));
    }, 700);

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setTaps([]);
      setComboCount(0);
    }, 2500);

    setTaps((prev) => {
      const isIdleReset = prev.length > 0 && now - prev[prev.length - 1] > 2500;
      const updated = isIdleReset ? [now] : [...prev, now].slice(-10);

      if (updated.length >= 2) {
        const intervals: number[] = [];
        for (let i = 1; i < updated.length; i++) {
          intervals.push(updated[i] - updated[i - 1]);
        }
        const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
        if (avgInterval > 0) {
          const calculated = Math.round(60000 / avgInterval);
          const clamped = Math.max(60, Math.min(220, calculated));
          setMeasuredBpm(clamped);

          const variance =
            intervals.reduce((acc, val) => acc + Math.abs(val - avgInterval), 0) / intervals.length;

          const currentCombo = updated.length;
          setComboCount(currentCombo);

          let badgeText = '';
          let badgeColor = '#C4FF00';

          if (currentCombo >= 6) {
            badgeText = `${currentCombo} STREAK`;
            badgeColor = '#FF4B4B';
          } else if (variance < 40) {
            badgeText = 'PERFECT RHYTHM';
            badgeColor = '#C4FF00';
          } else if (variance < 85) {
            badgeText = 'GOOD TEMPO';
            badgeColor = '#3B82F6';
          } else {
            badgeText = `TAP ${currentCombo}`;
            badgeColor = '#71717A';
          }

          const badgeId = Date.now() + Math.random();
          setFloatingBadges((b) => [...b.slice(-3), { id: badgeId, text: badgeText, color: badgeColor }]);
          setTimeout(() => {
            setFloatingBadges((b) => b.filter((item) => item.id !== badgeId));
          }, 900);
        }
      } else {
        const badgeId = Date.now();
        setFloatingBadges([{ id: badgeId, text: 'FIRST BEAT', color: '#C4FF00' }]);
        setTimeout(() => {
          setFloatingBadges((b) => b.filter((item) => item.id !== badgeId));
        }, 900);
      }
      return updated;
    });
  };

  const hasEnoughTaps = taps.length >= 2 && measuredBpm !== null;

  return (
    <div className="flex flex-col justify-between gap-6 px-5 pt-3 pb-6 select-none relative overflow-x-clip flex-1">
      {/* Clean Apple HIG Navigation Bar */}
      <header className="space-y-4 z-10">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={onBack}
            aria-label={lang === 'ko' ? '뒤로 가기' : 'Back'}
          >
            <ChevronLeft className="w-5 h-5 -ml-0.5" />
          </Button>

          {taps.length > 0 ? (
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={resetTaps}
              aria-label={lang === 'ko' ? '초기화' : 'Reset'}
              className="gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ko' ? '초기화' : 'Reset'}</span>
            </Button>
          ) : (
            <div className="h-9" />
          )}
        </div>

        <div>
          <p className="text-[12px] font-semibold text-muted-foreground mb-1">
            {lang === 'ko' ? '리듬 스튜디오 · 케이던스 측정' : 'Rhythm Studio · Cadence Meter'}
          </p>
          <h1 className="text-[34px] font-bold tracking-[-0.025em] text-foreground leading-none font-display">
            {lang === 'ko' ? '탭 템포' : 'Tap Tempo'}
          </h1>
          <p className="text-[13px] font-normal text-muted-foreground mt-2">
            {lang === 'ko'
              ? '달리는 발걸음 박자에 맞춰 아래 원형 패드를 연속으로 탭하세요.'
              : 'Tap the circular pad in sync with your running footsteps.'}
          </p>
        </div>
      </header>

      {/* Luminous Studio Tap Pad */}
      <main className="flex flex-col items-center justify-center text-center py-4 z-10">
        <div className="relative flex items-center justify-center">
          {/* Soft ambient zone aura */}
          <div
            className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl transition-colors duration-500"
            style={{ background: `radial-gradient(circle, ${auraGlow} 0%, transparent 70%)` }}
          />

          {/* Floating rhythm feedback */}
          <div className="absolute -top-11 inset-x-0 flex flex-col items-center pointer-events-none z-20">
            <AnimatePresence>
              {floatingBadges.map((badge) => (
                <motion.div
                  key={badge.id}
                  initial={{ y: 4, opacity: 0, scale: 0.85 }}
                  animate={{ y: -22, opacity: 1, scale: 1 }}
                  exit={{ y: -40, opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  className="px-3.5 py-1 rounded-full text-[11px] font-bold shadow-sm tracking-[0.04em] uppercase"
                  style={{
                    backgroundColor: badge.color,
                    color: badge.color === '#C4FF00' ? '#000000' : '#ffffff',
                  }}
                >
                  {badge.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Concentric ripple shockwaves */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <AnimatePresence>
              {shockwaves.map((wave) => (
                <motion.div
                  key={wave.id}
                  initial={{ scale: 0.92, opacity: 0.7 }}
                  animate={{ scale: 1.65, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="absolute w-60 h-60 rounded-full border-2 pointer-events-none"
                  style={{ borderColor: readableActiveColor }}
                />
              ))}
            </AnimatePresence>
          </div>

          {/* Tactile Studio Pad */}
          <button
            type="button"
            onClick={handleTap}
            className="relative w-60 h-60 rounded-full flex flex-col items-center justify-center p-6 bg-card border-2 cursor-pointer select-none transition-transform duration-100 shadow-[0_12px_40px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            style={{
              borderColor: hasEnoughTaps ? readableActiveColor : undefined,
            }}
          >
            {comboCount >= 3 && (
              <div
                className="absolute top-6 flex items-center gap-1 text-[11px] font-semibold tabular-nums tracking-[0.05em] uppercase"
                style={{ color: readableActiveColor }}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{comboCount} STREAK</span>
              </div>
            )}

            <span className="text-[64px] leading-none font-bold tracking-[-0.04em] tabular-nums text-foreground font-display">
              {measuredBpm ? measuredBpm : 'TAP'}
            </span>

            <span
              className="text-[12px] font-semibold px-3 py-0.5 rounded-full mt-2.5 transition-colors duration-200"
              style={
                hasEnoughTaps
                  ? {
                      backgroundColor: activeColor,
                      color: activeColor === '#C4FF00' ? '#000000' : '#ffffff',
                    }
                  : undefined
              }
            >
              {measuredBpm ? (
                lang === 'ko' ? 'BPM 감지됨' : 'BPM Detected'
              ) : (
                <span className="text-muted-foreground">
                  {lang === 'ko' ? '박자에 맞춰 터치' : 'Tap to the beat'}
                </span>
              )}
            </span>

            {/* 4-Beat Progress Dots */}
            <div className="absolute bottom-6 flex items-center gap-2">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`w-2 h-2 rounded-full transition-all duration-150 ${
                    taps.length >= step
                      ? 'scale-125'
                      : 'opacity-20 bg-foreground'
                  }`}
                  style={{
                    backgroundColor: taps.length >= step ? readableActiveColor : undefined,
                  }}
                />
              ))}
            </div>
          </button>
        </div>

        <p className="text-[12.5px] font-normal text-muted-foreground mt-6">
          {hasEnoughTaps
            ? lang === 'ko'
              ? '계속 탭할수록 더 정밀한 평균 케이던스가 계산됩니다.'
              : 'Keep tapping for a steadier average cadence.'
            : lang === 'ko'
            ? '최소 2번 이상 리듬에 맞춰 탭해 주세요.'
            : 'Tap at least twice to measure your tempo.'}
        </p>
      </main>

      {/* Bottom CTA Capsule Button */}
      <footer className="z-10">
        <Button
          type="button"
          size="lg"
          variant={hasEnoughTaps ? 'default' : 'secondary'}
          disabled={!hasEnoughTaps}
          onClick={() => onConfirmBpm(currentEffectiveBpm)}
          style={
            hasEnoughTaps
              ? {
                  backgroundColor: activeColor,
                  color: currentEffectiveBpm <= 130 ? '#000000' : '#FFFFFF',
                }
              : undefined
          }
          className="w-full font-bold tabular-nums shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
        >
          <Check className="w-[18px] h-[18px] stroke-[2.5]" />
          <span>
            {hasEnoughTaps
              ? lang === 'ko'
                ? `${currentEffectiveBpm} BPM으로 설정 완료`
                : `Use ${currentEffectiveBpm} BPM`
              : lang === 'ko'
              ? '박자에 맞춰 탭해 주세요'
              : 'Tap to measure BPM'}
          </span>
        </Button>
      </footer>
    </div>
  );
};
