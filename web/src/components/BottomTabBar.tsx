'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Home, Sliders, Radio, Library, Sparkles, LucideIcon } from 'lucide-react';
import { AppLanguage } from '@/types/song';
import { playPopSound } from '@/lib/soundEffects';

export type AppStep = 'home' | 'bpm' | 'tap' | 'category' | 'artists' | 'playlist';

export interface BottomTabBarProps {
  activeStep: AppStep;
  onSelectStep: (step: AppStep) => void;
  lang: AppLanguage;
  isDark: boolean;
  activeZoneColor?: string;
}

interface TabItem {
  id: AppStep;
  icon: LucideIcon;
  labelKo: string;
  labelEn: string;
  isActive: (current: AppStep) => boolean;
}

const TABS: TabItem[] = [
  {
    id: 'home',
    icon: Home,
    labelKo: '홈',
    labelEn: 'Home',
    isActive: (curr) => curr === 'home',
  },
  {
    id: 'bpm',
    icon: Sliders,
    labelKo: '케이던스',
    labelEn: 'Cadence',
    isActive: (curr) => curr === 'bpm' || curr === 'category',
  },
  {
    id: 'tap',
    icon: Radio,
    labelKo: '탭 템포',
    labelEn: 'Tap BPM',
    isActive: (curr) => curr === 'tap',
  },
  {
    id: 'playlist',
    icon: Library,
    labelKo: '플레이리스트',
    labelEn: 'Mix',
    isActive: (curr) => curr === 'playlist',
  },
  {
    id: 'artists',
    icon: Sparkles,
    labelKo: '아티스트',
    labelEn: 'Artists',
    isActive: (curr) => curr === 'artists',
  },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeStep,
  onSelectStep,
  lang,
  isDark,
  activeZoneColor = '#C4FF00',
}) => {
  const isLimeZone = activeZoneColor === '#C4FF00';
  const activeTint = isDark
    ? activeZoneColor
    : isLimeZone
    ? '#4D7C0F'
    : activeZoneColor === '#3B82F6'
    ? '#2563EB'
    : '#DC2626';

  const handleTabClick = (tabId: AppStep) => {
    playPopSound(true);
    onSelectStep(tabId);
  };

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-3.5 inset-x-0 z-50 flex justify-center pointer-events-none px-4"
    >
      <div className="pointer-events-auto liquid-glass w-full max-w-[396px] h-[60px] p-1.5 rounded-full flex items-center justify-between">
        {TABS.map((tab) => {
          const active = tab.isActive(activeStep);
          const Icon = tab.icon;
          const label = lang === 'ko' ? tab.labelKo : tab.labelEn;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className="relative flex-1 h-full rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {active && (
                <motion.div
                  layoutId="apple-tab-pill"
                  className="absolute inset-0 rounded-full bg-black/[0.06] dark:bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  transition={{
                    type: 'spring',
                    stiffness: 440,
                    damping: 34,
                    mass: 0.75,
                  }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center justify-center">
                <Icon
                  className={`w-[19px] h-[19px] transition-colors duration-150 ${
                    active ? '' : 'text-muted-foreground'
                  }`}
                  style={active ? { color: activeTint } : undefined}
                  strokeWidth={active ? 2.3 : 1.85}
                />
                <span
                  className={`text-[10px] tracking-[-0.01em] leading-none mt-1 transition-colors duration-150 ${
                    active ? 'font-semibold' : 'font-medium text-muted-foreground'
                  }`}
                  style={active ? { color: activeTint } : undefined}
                >
                  {label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
