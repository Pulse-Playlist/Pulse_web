'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  Minus,
  Plus,
  Hand,
  ArrowRight,
  Volume2,
  VolumeX,
  Activity,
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
  const brandLogo = isDark ? '/logos/logo-dark.png' : '/logos/logo-green.png';
  const lastTickTime = useRef(0);

  // Sync internal input state when prop changes
  useEffect(() => {
    setInputText(String(bpm));
  }, [bpm]);

  // Clean up looping metronome on unmount
  useEffect(() => {
    return () => {
      stopBpmMetronome();
    };
  }, []);

  // Determine BPM Zone, Colors & corresponding mini logo
  const getBpmZone = (val: number) => {
    if (val <= 130) {
      return {
        label: lang === 'ko' ? '조깅 · 웜업 페이스' : 'Jogging · Warmup Pace',
        color: '#C4FF00',
        textColor: 'text-[#C4FF00]',
        bgGlow: 'rgba(196, 255, 0, 0.22)',
        borderClass: 'border-[#C4FF00]/50',
        logo: '/logos/logo-green.png',
        badgeBg: 'bg-[#C4FF00] text-black',
      };
    }
    if (val <= 160) {
      return {
        label: lang === 'ko' ? '지속주 · 에어로빅 페이스' : 'Aerobic Steady Pace',
        color: '#3B82F6',
        textColor: 'text-[#3B82F6]',
        bgGlow: 'rgba(59, 130, 246, 0.22)',
        borderClass: 'border-[#3B82F6]/50',
        logo: '/logos/logo-blue.png',
        badgeBg: 'bg-[#3B82F6] text-white',
      };
    }
    return {
      label: lang === 'ko' ? '템포런 · 인터벌 스프린트' : 'Tempo · Interval Sprint',
      color: '#FF4B4B',
      textColor: 'text-[#FF4B4B]',
      bgGlow: 'rgba(255, 75, 75, 0.22)',
      borderClass: 'border-[#FF4B4B]/50',
      logo: '/logos/logo-red.png',
      badgeBg: 'bg-[#FF4B4B] text-white',
    };
  };

  const zone = getBpmZone(bpm);
  const readableZoneColor = getReadableZoneColor(bpm, isDark);
  const beatDuration = 60 / Math.max(60, Math.min(220, bpm));

  // Toggle Live Metronome Loop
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

  const handleNudge = (delta: number) => {
    handleUpdateBpmWithSound(bpm + delta);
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

  // Find closest preset
  const closestPresetBpm = BPM_PRESETS.reduce((prev, curr) =>
    Math.abs(curr.bpm - bpm) < Math.abs(prev.bpm - bpm) ? curr : prev
  ).bpm;

  return (
    <div className="flex flex-col gap-5 px-5 pt-3 pb-4 select-none relative overflow-x-clip">
      {/* Top Navigation & Large Title Section */}
      <header className="z-10 pt-1">
        {/* Row 1: Back Button, Brand Pill, Quick Controls */}
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={handleNavigateBack}
            aria-label={lang === 'ko' ? '이전' : 'Back'}
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md border border-border shadow-sm">
            <div className="relative w-5 h-5 rounded-full overflow-hidden border border-border">
              <Image src={brandLogo} alt="PULSE" fill sizes="20px" className="object-cover" />
            </div>
            <span className="font-black tracking-widest text-xs uppercase font-display text-foreground">
              PULSE
            </span>
          </div>

          <Button
            type="button"
            variant="glass"
            size="icon"
            onClick={handleToggleBeatLoop}
            aria-label={isPlayingBeat ? '메트로놈 끄기' : '메트로놈 켜기'}
            aria-pressed={isPlayingBeat}
            className={isPlayingBeat ? 'bg-zinc-900 dark:bg-zinc-800 border-transparent' : ''}
          >
            {isPlayingBeat ? (
              <Volume2 className="w-4 h-4" style={{ color: zone.color }} />
            ) : (
              <VolumeX className="w-4 h-4 text-muted-foreground" />
            )}
          </Button>
        </div>

        {/* Row 2: Large Title + Zone Capsule Pill */}
        <div className="flex items-center justify-between gap-2 mt-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
              {lang === 'ko' ? 'STEP 1 · 케이던스 설정' : 'STEP 1 · CADENCE SETUP'}
            </span>
            <h1 className="text-[32px] font-black tracking-tight text-foreground leading-none font-display">
              {lang === 'ko' ? '케이던스' : 'Cadence'}
            </h1>
          </div>

          <span
            className={`text-xs font-black px-3 py-1 rounded-full shadow-sm tracking-wide transition-all duration-300 shrink-0 ${zone.badgeBg}`}
          >
            {zone.label}
          </span>
        </div>

        {/* Horizontal BPM Preset Strip */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-2.5 mt-3 -mx-5 px-5 border-b border-border/60">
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
                className="h-8 px-3 tabular-nums"
              >
                {lang === 'ko' ? p.labelKo : p.labelEn}
              </Button>
            );
          })}
        </div>

        {/* Editorial Statement Headline */}
        <div className="my-3 text-left">
          <h2 className="text-[22px] sm:text-[24px] font-black tracking-tight leading-snug font-display">
            {lang === 'ko' ? (
              <>
                <span className="text-muted-foreground">현재 목표 케이던스는 </span>
                <span className="text-foreground tabular-nums">{bpm} BPM</span>
                <span className="text-muted-foreground"> · </span>
                <span style={{ color: readableZoneColor }}>{zone.label}</span>
                <span className="text-muted-foreground">입니다.</span>
              </>
            ) : (
              <>
                <span className="text-muted-foreground">You&apos;re locked into </span>
                <span className="text-foreground tabular-nums">{bpm} BPM</span>
                <span className="text-muted-foreground"> for </span>
                <span style={{ color: readableZoneColor }}>{zone.label}</span>
                <span className="text-muted-foreground">.</span>
              </>
            )}
          </h2>
          <p className="text-xs font-medium text-muted-foreground mt-1">
            {lang === 'ko'
              ? '러닝 보폭과 심박수에 최적화된 맞춤 비트를 설정하세요.'
              : 'Dial in your stride cadence to match your ideal running tempo.'}
          </p>
        </div>
      </header>

      {/* Main Glass Dial Card */}
      <main className="flex flex-col z-10">
        <Card className="relative p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-border shadow-sm">
                <Image src={zone.logo} alt="Zone Cover" fill sizes="28px" className="object-cover" />
              </div>
              <span className="text-xs font-black tracking-wide text-foreground">
                PULSE Engine
              </span>
            </div>

            <div
              className="flex items-center gap-1 text-[11px] font-bold tabular-nums"
              style={{ color: readableZoneColor }}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{beatDuration.toFixed(2)}s/beat</span>
            </div>
          </div>

          {/* Stepper & Number Display */}
          <div className="flex items-center justify-center gap-4 py-2">
            <Button
              type="button"
              variant="glass"
              size="icon"
              onClick={() => handleNudge(-1)}
              aria-label={lang === 'ko' ? '1 감소' : '-1 BPM'}
              className="w-12 h-12"
            >
              <Minus className="w-5 h-5 stroke-[2.5]" />
            </Button>

            <div className="flex items-baseline justify-center">
              <input
                type="text"
                inputMode="numeric"
                value={inputText}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                aria-label="BPM 숫자 입력"
                className="w-32 text-center text-6xl font-black tracking-tighter tabular-nums text-foreground bg-transparent border-b-2 border-transparent focus-visible:border-current focus-visible:outline-none font-display transition-colors"
                style={{ caretColor: readableZoneColor }}
              />
              <span
                className="text-xs font-black px-2.5 py-0.5 rounded-full ml-1.5 shadow-sm transition-colors duration-300"
                style={{
                  backgroundColor: zone.color,
                  color: bpm <= 130 ? '#000000' : '#ffffff',
                }}
              >
                BPM
              </span>
            </div>

            <Button
              type="button"
              variant="glass"
              size="icon"
              onClick={() => handleNudge(1)}
              aria-label={lang === 'ko' ? '1 증가' : '+1 BPM'}
              className="w-12 h-12"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </Button>
          </div>

          {/* Smooth Tactile Slider */}
          <div className="mt-4 px-1">
            <input
              type="range"
              min={80}
              max={200}
              step={1}
              value={Math.max(80, Math.min(200, bpm))}
              onChange={handleSliderChange}
              aria-label={lang === 'ko' ? '목표 BPM 슬라이더' : 'Target BPM slider'}
              style={{
                accentColor: zone.color,
                ['--slider-thumb-color' as string]: zone.color,
              }}
              className="w-full cursor-pointer h-2 bg-muted rounded-lg appearance-none"
            />
            <div className="flex justify-between text-[11px] font-bold text-muted-foreground tabular-nums mt-2">
              <span className={bpm <= 130 ? 'text-foreground font-black' : ''}>
                80 ({lang === 'ko' ? '웜업' : 'Warmup'})
              </span>
              <span className={bpm > 130 && bpm <= 160 ? 'text-foreground font-black' : ''}>
                140 ({lang === 'ko' ? '조깅' : 'Jogging'})
              </span>
              <span className={bpm > 160 ? 'text-foreground font-black' : ''}>
                200 ({lang === 'ko' ? '스프린트' : 'Sprint'})
              </span>
            </div>
          </div>

          {/* Live Beat Audio Feedback Toggle inside Card */}
          <div className="mt-4 pt-3 border-t border-border">
            <Button
              type="button"
              variant="glass"
              size="default"
              onClick={handleToggleBeatLoop}
              aria-pressed={isPlayingBeat}
              className={`w-full h-10 text-xs tabular-nums ${
                isPlayingBeat
                  ? 'bg-zinc-900 dark:bg-zinc-800 text-white border-2 hover:bg-zinc-900 dark:hover:bg-zinc-800'
                  : ''
              }`}
              style={isPlayingBeat ? { borderColor: zone.color } : undefined}
            >
              {isPlayingBeat ? (
                <>
                  <Volume2 className="w-4 h-4" style={{ color: zone.color }} />
                  <span>
                    {lang === 'ko'
                      ? `${bpm} BPM 실시간 메트로놈 정지`
                      : `Stop ${bpm} BPM metronome`}
                  </span>
                  <div className="flex items-center gap-1 ml-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-1.5 rounded-full transition-transform ${
                          pulseCount === idx ? 'bg-current scale-150' : 'opacity-30 bg-current'
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-muted-foreground" />
                  <span>{lang === 'ko' ? '이 템포 비트 들어보기' : 'Preview this beat'}</span>
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Tap Tempo Capsule Button */}
        <Button
          type="button"
          variant="glass"
          size="default"
          onClick={handleNavigateTapTempo}
          className="w-full mt-3 text-xs"
        >
          <Hand className="w-4 h-4" style={{ color: readableZoneColor }} />
          <span>
            {lang === 'ko'
              ? '내 발걸음에 맞추기? 화면 탭해서 템포 찾기'
              : 'Match your stride? Tap tempo to find BPM'}
          </span>
        </Button>
      </main>

      {/* Bottom CTA Button */}
      <footer className="mt-2 z-10">
        <Button
          type="button"
          size="lg"
          onClick={handleNavigateNext}
          style={{
            backgroundColor: zone.color,
            color: bpm <= 130 ? '#000000' : '#FFFFFF',
          }}
          className="w-full font-black shadow-sm"
        >
          <span>{lang === 'ko' ? '다음 단계 (장르 선택)' : 'Next (Select Genres)'}</span>
          <ArrowRight className="w-5 h-5 stroke-[2.5]" />
        </Button>
      </footer>
    </div>
  );
};
