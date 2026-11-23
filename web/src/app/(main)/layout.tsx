import React from 'react';
import { PulseProvider } from '@/components/PulseProvider';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <PulseProvider>{children}</PulseProvider>;
}
