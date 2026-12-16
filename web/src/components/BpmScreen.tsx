'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Hand,
  ArrowRight,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  playDialTick,
  startBpmMetronome,
  updateBpmMetronome,
  stopBpmMetronome,
} from '@/lib/soundEffects';
import { getReadableZoneColor } from '@/lib/playlistGenerator';
import { AppLanguage } from '@/types/song';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface BpmScreenProps {
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  onOpenTapTempo: () => void;
  onNext: () => void;
  onBack: () => void;
  isDark: boolean;
  lang?: AppLanguage;
}

const BPM_PRESETS = [
  { bpm: 120, labelKo: '120 웜업', labelEn: '120 Warm' },
  { bpm: 140, labelKo: '140 조깅', labelEn: '140 Jog' },
  { bpm: 160, labelKo: '160 지속주', labelEn: '160 Run' },
  { bpm: 170, labelKo: '170 템포', labelEn: '170 Tempo' },
  { bpm: 180, labelKo: '180 스프린트', labelEn: '180 Sprint' },
];

export const BpmScreen: React.FC<BpmScreenProps> = ({
  bpm,
  onChangeBpm,
  onOpenTapTempo,
  onNext,
  onBack,
  isDark,
  lang = 'ko',
}) => {
  const [inputText, setInputText] = useState(String(bpm));
  const [isPlayingBeat, setIsPlayingBeat] = useState(false);
  const [pulseCount, setPulseCount] = useState(0);
  const lastTickTime = useRef(0);

  useEffect(() => {
    setInputText(String(bpm));
  }, [bpm]);

  useEffect(() => {
    return () => {
      stopBpmMetronome();
    };
  }, []);

  const getBpmZone = (val: number) => {
    if (val <= 130) {
      return {
        label: lang === 'ko' ? '조깅 · 웜업 페이스' : 'Jogging · Warmup',
        color: '#C4FF00',
        glow: isDark ? 'rgba(196, 255, 0, 0.16)' : 'rgba(132, 204, 22, 0.14)',
        badgeBg: 'bg-[#C4FF00] text-black',
      };
    }
    if (val <= 160) {
      return {
        label: lang === 'ko' ? '지속주 · 에어로빅 페이스' : 'Aerobic Steady Pace',
        color: '#3B82F6',
        glow: isDark ? 'rgba(59, 130, 246, 0.18)' : 'rgba(59, 130, 246, 0.12)',
        badgeBg: 'bg-[#3B82F6] text-white',
      };
    }
    return {
      label: lang === 'ko' ? '템포런 · 인터벌 스프린트' : 'Tempo · Sprint',
      color: '#FF4B4B',
      glow: isDark ? 'rgba(255, 75, 75, 0.18)' : 'rgba(255, 75, 75, 0.12)',
      badgeBg: 'bg-[#FF4B4B] text-white',
    };
  };

  const zone = getBpmZone(bpm);
  const readableZoneColor = getReadableZoneColor(bpm, isDark);
  const beatDuration = 60 / Math.max(60, Math.min(220, bpm));
  const sliderClamped = Math.max(80, Math.min(200, bpm));
  const sliderPct = ((sliderClamped - 80) / (200 - 80)) * 100;

  const handleToggleBeatLoop = () => {
    if (isPlayingBeat) {
      stopBpmMetronome();
      setIsPlayingBeat(false);
    } else {
      startBpmMetronome(bpm, () => {
        setPulseCount((c) => (c + 1) % 4);
      });
      setIsPlayingBeat(true);
    }
  };

  const handleUpdateBpmWithSound = (newBpm: number) => {
    const clamped = Math.max(60, Math.min(220, newBpm));
    const now = performance.now();
    if (now - lastTickTime.current > 35) {
      playDialTick(clamped);
      lastTickTime.current = now;
    }
    onChangeBpm(clamped);
    if (isPlayingBeat) {
      updateBpmMetronome(clamped);
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      handleUpdateBpmWithSound(val);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setInputText(raw);
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num >= 60 && num <= 220) {
      handleUpdateBpmWithSound(num);
    }
  };

  const handleInputBlur = () => {
    const num = parseInt(inputText, 10);
    if (isNaN(num)) {
      setInputText(String(bpm));
    } else {
      const clamped = Math.max(60, Math.min(220, num));
      handleUpdateBpmWithSound(clamped);
      setInputText(String(clamped));
    }
  };

  const handleNavigateNext = () => {
    stopBpmMetronome();
    setIsPlayingBeat(false);
    onNext();
  };

  const handleNavigateTapTempo = () => {
    stopBpmMetronome();
    setIsPlayingBeat(false);
    onOpenTapTempo();
  };

  const handleNavigateBack = () => {
    stopBpmMetronome();
    setIsPlayingBeat(false);
    onBack();
  };

  const closestPresetBpm = BPM_PRESETS.reduce((prev, curr) =>
    Math.abs(curr.bpm - bpm) < Math.abs(prev.bpm - bpm) ? curr : prev
  ).bpm;

  return (
    <div className="flex flex-col gap-5 px-5 pt-3 pb-6 select-none relative overflow-x-clip">
      {/* Clean Apple HIG Navigation Bar */}
      <header className="space-y-4">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={handleNavigateBack}
            aria-label={lang === 'ko' ? '이전' : 'Back'}
          >
            <ChevronLeft className="w-5 h-5 -ml-0.5" />
          </Button>

          <Button
            type="button"
            variant={isPlayingBeat ? 'default' : 'glass'}
            size="sm"
            onClick={handleToggleBeatLoop}
            aria-pressed={isPlayingBeat}
            className="gap-1.5 px-3.5"
          >
            {isPlayingBeat ? (
              <>
                <Volume2 className="w-4 h-4" style={{ color: zone.color }} />
                <span>{lang === 'ko' ? '비트 정지' : 'Stop Beat'}</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-muted-foreground" />
                <span>{lang === 'ko' ? '메트로놈' : 'Metronome'}</span>
              </>
            )}
          </Button>
        </div>

        {/* Large Title */}
        <div>
          <p className="text-[12px] font-semibold text-muted-foreground mb-1">
            {lang === 'ko' ? '1단계 · 목표 케이던스' : 'Step 1 · Target Cadence'}
          </p>
          <h1 className="text-[34px] font-bold tracking-[-0.025em] text-foreground leading-none font-display">
            {lang === 'ko' ? '케이던스' : 'Cadence'}
          </h1>
        </div>
      </header>

      {/* Main Fitness+ Cadence Dial Card */}
      <main className="flex flex-col gap-4">
        <Card className="relative p-5 overflow-hidden">
          {/* Subtle ambient radial zone aura */}
          <div
            className="pointer-events-none absolute -top-20 inset-x-0 h-52 blur-3xl transition-colors duration-500"
            style={{ background: `radial-gradient(circle, ${zone.glow} 0%, transparent 70%)` }}
          />

          {/* Top Metadata Row */}
          <div className="relative z-10 flex items-center justify-between">
            <span
              className="text-[12px] font-semibold tracking-[-0.01em] transition-colors duration-300"
              style={{ color: readableZoneColor }}
            >
              {zone.label}
            </span>
            <span className="text-[12px] font-medium tabular-nums text-muted-foreground">
              {beatDuration.toFixed(2)}s / beat
            </span>
          </div>

          {/* Giant Display BPM Numeral + Steppers */}
          <div className="relative z-10 flex items-center justify-between gap-2 pt-5 pb-3">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => handleUpdateBpmWithSound(bpm - 1)}
              aria-label={lang === 'ko' ? '1 감소' : '-1 BPM'}
              className="w-11 h-11"
            >
              <Minus className="w-5 h-5 stroke-[2.25]" />
            </Button>

            <div className="flex flex-col items-center">
              <input
                type="text"
                inputMode="numeric"
                value={inputText}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                aria-label="BPM 숫자 입력"
                className="w-36 text-center text-[68px] leading-none font-bold tracking-[-0.04em] tabular-nums text-foreground bg-transparent border-b-2 border-transparent focus-visible:border-current focus-visible:outline-none font-display"
                style={{ caretColor: readableZoneColor }}
              />
              <span className="text-[12px] font-semibold tracking-[0.12em] uppercase text-muted-foreground mt-1">
                BPM
              </span>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => handleUpdateBpmWithSound(bpm + 1)}
              aria-label={lang === 'ko' ? '1 증가' : '+1 BPM'}
              className="w-11 h-11"
            >
              <Plus className="w-5 h-5 stroke-[2.25]" />
            </Button>
          </div>

          {/* Live 4-Beat Pulse Bar */}
          <div className="relative z-10 flex items-center justify-center gap-2 py-2">
            {[0, 1, 2, 3].map((idx) => {
              const activeDot = isPlayingBeat && pulseCount === idx;
              return (
                <span
                  key={idx}
                  className="w-2 h-2 rounded-full transition-all duration-150"
                  style={{
                    backgroundColor: activeDot ? readableZoneColor : undefined,
                    transform: activeDot ? 'scale(1.45)' : 'scale(1)',
                    opacity: activeDot ? 1 : 0.22,
                  }}
                >
                  {!activeDot && (
                    <span className="block w-full h-full rounded-full bg-foreground" />
                  )}
                </span>
              );
            })}
          </div>

          {/* Apple HIG Fluid Range Slider */}
          <div className="relative z-10 mt-3 px-0.5">
            <input
              type="range"
              min={80}
              max={200}
              step={1}
              value={sliderClamped}
              onChange={handleSliderChange}
              aria-label={lang === 'ko' ? '목표 BPM 슬라이더' : 'Target BPM slider'}
              style={
                {
                  '--slider-pct': `${sliderPct}%`,
                  '--slider-fill-color': readableZoneColor,
                } as React.CSSProperties
              }
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11.5px] font-medium text-muted-foreground tabular-nums mt-1">
              <span className={bpm <= 130 ? 'text-foreground font-semibold' : ''}>
                80 {lang === 'ko' ? '웜업' : 'Warm'}
              </span>
              <span className={bpm > 130 && bpm <= 160 ? 'text-foreground font-semibold' : ''}>
                140 {lang === 'ko' ? '조깅' : 'Jog'}
              </span>
              <span className={bpm > 160 ? 'text-foreground font-semibold' : ''}>
                200 {lang === 'ko' ? '스프린트' : 'Sprint'}
              </span>
            </div>
          </div>
        </Card>

        {/* Horizontal BPM Presets */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none -mx-5 px-5 py-0.5">
          {BPM_PRESETS.map((p) => {
            const isSelected = p.bpm === closestPresetBpm;
            return (
              <Button
                key={p.bpm}
                type="button"
                variant={isSelected ? 'pillActive' : 'pill'}
                size="pill"
                aria-pressed={isSelected}
                onClick={() => handleUpdateBpmWithSound(p.bpm)}
                className="h-9 px-3.5 tabular-nums"
              >
                {lang === 'ko' ? p.labelKo : p.labelEn}
              </Button>
            );
          })}
        </div>

        {/* Classic iOS Inset Grouped Navigation Cell for Tap Tempo */}
        <button
          type="button"
          onClick={handleNavigateTapTempo}
          className="w-full text-left rounded-[20px] bg-card border border-black/[0.04] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_rgba(0,0,0,0.04)] dark:shadow-none px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-card/80 active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
              style={{ backgroundColor: zone.glow, color: readableZoneColor }}
            >
              <Hand className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold text-foreground leading-snug">
                {lang === 'ko' ? '발걸음 탭해서 BPM 찾기' : 'Find BPM with Tap Tempo'}
              </div>
              <div className="text-[12px] font-normal text-muted-foreground truncate mt-0.5">
                {lang === 'ko'
                  ? '화면을 박자에 맞춰 터치하면 자동 측정돼요'
                  : 'Tap along to your natural stride rhythm'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/70 shrink-0" />
        </button>
      </main>

      {/* Primary Bottom Pill CTA */}
      <footer className="pt-1">
        <Button
          type="button"
          size="lg"
          onClick={handleNavigateNext}
          style={{
            backgroundColor: zone.color,
            color: bpm <= 130 ? '#000000' : '#FFFFFF',
          }}
          className="w-full font-bold shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
        >
          <span>{lang === 'ko' ? '다음 · 장르 선택' : 'Continue · Choose Genres'}</span>
          <ArrowRight className="w-[18px] h-[18px] stroke-[2.25]" />
        </Button>
      </footer>
    </div>
  );
};
