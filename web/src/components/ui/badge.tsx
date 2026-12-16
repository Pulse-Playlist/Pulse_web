import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center justify-center gap-1 rounded-full font-semibold tabular-nums transition-colors select-none whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-secondary text-secondary-foreground',
        brand: 'bg-[#C4FF00] text-black font-bold',
        brandSoft:
          'bg-[#C4FF00]/18 text-[#3f6212] dark:text-[#C4FF00] font-semibold',
        dangerSoft: 'bg-[#FF4B4B]/14 text-[#DC2626] dark:text-[#FF5E5E] font-semibold',
        infoSoft: 'bg-[#3B82F6]/14 text-[#2563EB] dark:text-[#60A5FA] font-semibold',
        outline: 'border border-border text-muted-foreground',
      },
      size: {
        sm: 'px-2 py-0.5 text-[11px] leading-tight',
        md: 'px-3 py-1 text-[12px] leading-tight',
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
