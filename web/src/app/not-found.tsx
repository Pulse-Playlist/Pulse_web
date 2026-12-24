import React from 'react';
import Link from 'next/link';
import { Compass, Home } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] dark:bg-[#070709] flex justify-center items-start">
      <div className="max-w-[430px] w-full mx-auto min-h-dvh overflow-x-clip shadow-2xl border-x border-border bg-background relative flex flex-col items-center justify-center px-5 py-12 text-center">
        <Card className="w-full rounded-[28px] p-6 shadow-xl flex flex-col items-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center">
            <Compass className="w-8 h-8 text-[#3B82F6]" />
          </div>

          <div className="space-y-1.5">
            <Badge variant="infoSoft" size="sm" className="uppercase tracking-widest px-2.5">
              404 NOT FOUND
            </Badge>
            <h1 className="text-[22px] font-black tracking-tight text-foreground font-display pt-1">
              코스를 이탈했어요
            </h1>
            <p className="text-[13px] font-medium text-muted-foreground leading-relaxed">
              요청하신 페이지가 존재하지 않거나 이동되었습니다.
              <br />
              홈으로 돌아가 러닝 플레이리스트를 만들어 보세요.
            </p>
          </div>

          <Button asChild variant="brand" className="w-full">
            <Link href="/">
              <Home className="w-4 h-4 stroke-[2.5]" />
              <span>홈으로 돌아가기</span>
            </Link>
          </Button>
        </Card>
      </div>
    </div>
  );
}
