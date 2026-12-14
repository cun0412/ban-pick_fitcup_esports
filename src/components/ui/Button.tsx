import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'blue' | 'red' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  chamfer?: boolean;
  icon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-fc-primary hover:bg-fc-primary-light text-black font-semibold border border-transparent',
  accent:
    'bg-fc-accent hover:brightness-110 text-white font-semibold border border-transparent',
  secondary:
    'bg-fc-surface hover:bg-fc-elevated text-fc-fg border border-white/15 hover:border-fc-primary/60 font-medium',
  ghost:
    'bg-transparent hover:bg-white/5 text-fc-muted-fg hover:text-fc-fg border border-transparent font-medium',
  blue:
    'bg-fc-blue hover:brightness-110 text-white font-semibold border border-transparent',
  red:
    'bg-fc-red hover:brightness-110 text-white font-semibold border border-transparent',
  destructive:
    'bg-fc-destructive/15 hover:bg-fc-destructive text-red-300 hover:text-white border border-fc-destructive/40 font-semibold',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-4 text-xs gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-11 px-7 text-sm gap-2',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', chamfer = true, icon, className = '', children, disabled, ...props }, ref) => {
    const shapeClass = chamfer && variant !== 'ghost' ? 'fc-chamfer-sm' : 'rounded';
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`inline-flex items-center justify-center uppercase tracking-wide transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${shapeClass} ${className}`}
        {...props}
      >
        {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
