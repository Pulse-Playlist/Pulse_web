'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ShieldAlert, Timer, RotateCw, Home } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function RateLimitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawRetry = Number(searchParams.get('retry'));
  const initialWait = Number.isFinite(rawRetry) ? Math.min(120, Math.max(5, Math.ceil(rawRetry))) : 15;
  const [secondsLeft, setSecondsLeft] = useState<number>(initialWait);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const progressRatio = initialWait > 0 ? ((initialWait - secondsLeft) / initialWait) * 100 : 100;
  const canRetry = secondsLeft === 0;

  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] dark:bg-[#070709] flex justify-center items-start">
      <div className="max-w-[430px] w-full mx-auto min-h-dvh overflow-x-clip shadow-2xl border-x border-border bg-background relative flex flex-col items-center justify-center px-5 py-12 text-center">
        <Card className="w-full rounded-[28px] p-6 shadow-xl flex flex-col items-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#FF4B4B]/15 border border-[#FF4B4B]/30 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 text-[#FF4B4B]" />
          </div>

          <div className="space-y-1.5">
            <Badge variant="dangerSoft" size="sm" className="uppercase tracking-widest px-2.5">
              429 TOO MANY REQUESTS
            </Badge>
            <h1 className="text-[22px] font-black tracking-tight text-foreground font-display pt-1">
              잠시 호흡을 가다듬어 주세요
            </h1>
            <p className="text-[13px] font-medium text-muted-foreground leading-relaxed">
              짧은 시간 동안 요청이 너무 많이 발생하여
              <br />
              서버 보호를 위해 잠시 접근이 제한되었습니다.
            </p>
          </div>

          <div className="w-full rounded-2xl p-4 bg-background border border-border space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Timer className="w-4 h-4 text-[#4D7C0F] dark:text-[#C4FF00]" />
                <span>재시도 가능 시간</span>
              </span>
              <span className="text-[15px] font-black tabular-nums text-foreground">
                {canRetry ? '준비 완료' : `${secondsLeft}초 후`}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressRatio}%`,
                  backgroundColor: canRetry ? '#C4FF00' : '#3B82F6',
                }}
              />
            </div>
          </div>

          <div className="w-full space-y-2 pt-1">
            <Button
              type="button"
              variant={canRetry ? 'brand' : 'secondary'}
              disabled={!canRetry}
              onClick={() => router.push('/')}
              className="w-full tabular-nums"
            >
              <RotateCw className="w-4 h-4 stroke-[2.5]" />
              <span>{canRetry ? '다시 시작하기' : `${secondsLeft}초 후 다시 시도 가능`}</span>
            </Button>

            <Button asChild variant="secondary" className="w-full bg-background">
              <a href="/">
                <Home className="w-4 h-4" />
                <span>홈 화면으로 이동</span>
              </a>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function RateLimitPage() {
  return (
    <Suspense fallback={null}>
      <RateLimitContent />
    </Suspense>
  );
}
