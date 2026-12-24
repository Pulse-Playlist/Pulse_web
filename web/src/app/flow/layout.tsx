import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PULSE Flow Tester',
  robots: { index: false, follow: false },
};

export default function FlowLayout({ children }: { children: React.ReactNode }) {
  return children;
}
