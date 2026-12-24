import type { Metadata, Viewport } from 'next';
import { Inter, Outfit, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-outfit',
  display: 'swap',
});

const notoSansKr = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '700', '900'],
  variable: '--font-noto-kr',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PULSE — 러닝 케이던스 플레이리스트 빌더',
  description: '내 발걸음 템포(BPM)에 딱 맞는 30곡 러닝 플레이리스트',
  icons: {
    icon: '/logos/logo-green.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ko"
      className={`dark ${inter.variable} ${outfit.variable} ${notoSansKr.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans antialiased bg-[#F0F2F5] dark:bg-[#070709] text-foreground">
        {children}
      </body>
    </html>
  );
}
