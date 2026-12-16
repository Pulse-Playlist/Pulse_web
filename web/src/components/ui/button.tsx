'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:opacity-90 font-black',
        brand: 'bg-[#C4FF00] text-black shadow-sm hover:bg-[#B8F500] font-black',
        secondary:
          'bg-secondary text-secondary-foreground border border-border/80 hover:bg-secondary/80 shadow-sm',
        glass:
          'bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border border-black/[0.08] dark:border-white/[0.12] text-foreground shadow-sm hover:bg-white dark:hover:bg-zinc-800',
        ghost:
          'text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10 hover:text-foreground',
        pill: 'bg-secondary/90 text-muted-foreground border border-transparent hover:bg-secondary hover:text-foreground',
        pillActive: 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-sm font-black',
        destructive: 'bg-destructive text-destructive-foreground shadow-sm hover:opacity-90',
      },
      size: {
        default: 'h-11 px-5 text-[13px]',
        lg: 'h-[52px] px-6 text-[15px]',
        sm: 'h-9 px-3.5 text-xs',
        pill: 'h-9 px-3.5 text-xs shrink-0',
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
