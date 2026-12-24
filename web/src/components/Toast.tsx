'use client';

import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'info' | 'success' | 'warning';
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onClose();
    }, 2800);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isWarning = toast.type === 'warning';
  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 inset-x-0 z-50 flex justify-center pointer-events-none px-4"
    >
      <div
        key={toast.id}
        className="liquid-glass max-w-[380px] flex items-center gap-2.5 px-4 py-2.5 rounded-full text-foreground animate-in fade-in slide-in-from-top-3 duration-200"
      >
        {isWarning && (
          <AlertCircle className="w-[18px] h-[18px] text-amber-500 dark:text-amber-400 shrink-0 animate-shake" />
        )}
        {isSuccess && (
          <CheckCircle2 className="w-[18px] h-[18px] text-[#4D7C0F] dark:text-[#C4FF00] shrink-0" />
        )}
        {!isWarning && !isSuccess && (
          <Info className="w-[18px] h-[18px] text-blue-500 dark:text-blue-400 shrink-0" />
        )}
        <span className="text-[13px] font-semibold tracking-[-0.01em] leading-snug">
          {toast.text}
        </span>
      </div>
    </div>
  );
};
