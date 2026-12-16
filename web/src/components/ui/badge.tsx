import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center justify-center gap-1 rounded-full font-bold tabular-nums transition-colors select-none whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-secondary text-secondary-foreground border border-border/70',
        brand: 'bg-[#C4FF00] text-black font-black shadow-sm',
        brandSoft:
          'bg-[#C4FF00]/15 text-[#3f6212] dark:text-[#C4FF00] border border-[#C4FF00]/35 font-black',
        dangerSoft: 'bg-[#FF4B4B]/15 text-red-600 dark:text-[#FF4B4B] border border-[#FF4B4B]/30 font-black',
        infoSoft: 'bg-[#3B82F6]/15 text-blue-600 dark:text-[#3B82F6] border border-[#3B82F6]/30 font-black',
        outline: 'border border-border text-muted-foreground',
      },
      size: {
        sm: 'px-2 py-0.5 text-[10px] leading-tight',
        md: 'px-3 py-1 text-xs leading-tight',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, size }), className)} {...props} />;
}

export { Badge, badgeVariants };
