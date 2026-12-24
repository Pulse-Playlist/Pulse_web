'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.01em] transition-all duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:opacity-90 font-semibold',
        brand: 'bg-[#C4FF00] text-black shadow-sm hover:bg-[#b8f200] font-bold',
        secondary:
          'bg-secondary/90 text-secondary-foreground hover:bg-secondary border border-black/[0.04] dark:border-white/[0.06]',
        glass:
          'liquid-glass-subtle text-foreground hover:bg-white/90 dark:hover:bg-zinc-800/90',
        ghost:
          'text-muted-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-foreground',
        pill: 'bg-card text-muted-foreground border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:text-foreground',
        pillActive: 'bg-foreground text-background shadow-sm font-semibold',
        destructive: 'bg-destructive text-destructive-foreground shadow-sm hover:opacity-90',
      },
      size: {
        default: 'h-11 px-5 text-[14px]',
        lg: 'h-[52px] px-6 text-[15px]',
        sm: 'h-9 px-3.5 text-[13px]',
        pill: 'h-8 px-3.5 text-[12px] shrink-0',
        icon: 'h-10 w-10 p-0 shrink-0',
        'icon-sm': 'h-9 w-9 p-0 shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
