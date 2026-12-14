import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  chamfer?: boolean;
  hatch?: boolean;
  accentTop?: 'primary' | 'blue' | 'red' | 'none';
  children: ReactNode;
}

const ACCENT_BAR: Record<NonNullable<CardProps['accentTop']>, string> = {
  primary: 'bg-fc-primary',
  blue: 'bg-fc-blue',
  red: 'bg-fc-red',
  none: '',
};

export function Card({
  chamfer = false,
  hatch = false,
  accentTop = 'none',
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`relative bg-fc-surface border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_10px_24px_rgba(0,0,0,0.45)] overflow-hidden ${
        chamfer ? 'fc-chamfer-md' : 'rounded-md'
      } ${hatch ? 'fc-tactical-hatch' : ''} ${className}`}
      {...props}
    >
      {accentTop !== 'none' && <div className={`h-[2px] w-full ${ACCENT_BAR[accentTop]}`} />}
      {children}
    </div>
  );
}
