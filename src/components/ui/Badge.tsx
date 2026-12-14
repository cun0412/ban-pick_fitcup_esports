import type { ReactNode } from 'react';

export type BadgeVariant = 'primary' | 'blue' | 'red' | 'success' | 'warning' | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  primary: 'bg-fc-primary/15 text-fc-primary-light border-fc-primary/35',
  blue: 'bg-fc-blue/15 text-blue-300 border-fc-blue/35',
  red: 'bg-fc-red/15 text-red-300 border-fc-red/35',
  success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  neutral: 'bg-white/5 text-fc-muted-fg border-white/15',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider border rounded-sm whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
