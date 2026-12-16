'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RotateCw, Home } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('PULSE Application Error:', error);
  }, [error]);

  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] dark:bg-[#070709] flex justify-center items-start">
      <div className="max-w-[430px] w-full mx-auto min-h-dvh overflow-x-clip shadow-2xl border-x border-border bg-background relative flex flex-col items-center justify-center px-5 py-12 text-center">
        <Card className="w-full rounded-[28px] p-6 shadow-xl flex flex-col items-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#FF4B4B]/15 border border-[#FF4B4B]/30 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-[#FF4B4B]" />
          </div>

          <div className="space-y-1.5">
            <Badge variant="dangerSoft" size="sm" className="uppercase tracking-widest px-2.5">
              SYSTEM ERROR
            </Badge>
            <h1 className="text-[22px] font-black tracking-tight text-foreground font-display pt-1">
              일시적인 오류가 발생했어요
            </h1>
            <p className="text-[13px] font-medium text-muted-foreground leading-relaxed">
              페이지를 불러오는 중 예상치 못한 문제가 발생했습니다.
              <br />
              잠시 후 다시 시도해 주세요.
            </p>
          </div>

          {error?.message && (
            <div className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-left">
              <p className="text-[11px] font-mono text-muted-foreground truncate">
                {error.message}
              </p>
            </div>
          )}

          <div className="w-full space-y-2 pt-1">
            <Button type="button" variant="brand" onClick={() => reset()} className="w-full">
              <RotateCw className="w-4 h-4 stroke-[2.5]" />
              <span>다시 시도하기</span>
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
